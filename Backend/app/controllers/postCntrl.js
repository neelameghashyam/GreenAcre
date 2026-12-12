import Post from '../models/postModel.js';
import { rejectIfInvalid, pick, assignDefined, ownedFilter, isStaff, canView } from '../utils/helpers.js';
import { MAX_LISTING_IMAGES, saveWithImages, removeImages, currentImages } from '../utils/images.js';

const postCntrl = {};

const EDITABLE_FIELDS = [
    'type', 'propertyType', 'mapLocation', 'description', 'state', 'city',
    'pincode', 'address', 'area', 'unitMeasurement', 'ownerShip', 'price'
];

// Create a post
postCntrl.create = async (req, res) => {
    if (rejectIfInvalid(req, res)) return;

    const post = new Post({ ...pick(req.body, EDITABLE_FIELDS), user: req.userId });
    await saveWithImages(post, req, MAX_LISTING_IMAGES);
    res.status(201).json(post);
};

// Edit a post (staff: any post, users: their own)
postCntrl.edit = async (req, res) => {
    if (rejectIfInvalid(req, res)) return;

    const post = await Post.findOne(ownedFilter(req, req.params.id));
    if (!post) {
        return res.status(404).json({ error: "Post not found or you are not authorized to edit it" });
    }

    assignDefined(post, req.body, EDITABLE_FIELDS);
    await saveWithImages(post, req, MAX_LISTING_IMAGES);
    res.status(200).json(post);
};

// Delete a post (staff: any post, users: their own)
postCntrl.deletePost = async (req, res) => {
    const post = await Post.findOneAndDelete(ownedFilter(req, req.params.id));
    if (!post) {
        return res.status(404).json({ error: "Post not found" });
    }
    await removeImages(currentImages(post));
    res.status(200).json(post);
};

// Get all posts: the public sees approved posts, staff see everything
postCntrl.allPosts = async (req, res) => {
    const filter = isStaff(req) ? {} : { approved: true };
    const posts = await Post.find(filter);
    res.status(200).json(posts);
};

// Get all posts of the logged-in user
postCntrl.allPostsOfUser = async (req, res) => {
    const posts = await Post.find({ user: req.userId });
    res.status(200).json(posts);
};

// Get a single post by ID
postCntrl.getPost = async (req, res) => {
    const post = await Post.findById(req.params.id);
    if (!post || !canView(req, post)) {
        return res.status(404).json({ error: "No post found" });
    }
    res.status(200).json(post);
};

postCntrl.approvePosts = async (req, res) => {
    const post = await Post.findByIdAndUpdate(req.params.id, { approved: true }, { new: true });
    if (!post) {
        return res.status(404).json({ error: "Post not found" });
    }
    res.status(200).json("Post approved successfully");
};

postCntrl.views = async (req, res) => {
    const post = await Post.findOneAndUpdate(
        { _id: req.params.id, approved: true },
        { $inc: { views: 1 } },
        { new: true }
    );
    if (!post) {
        return res.status(404).json({ error: "Post not found" });
    }
    res.status(200).json({ views: post.views });
};

export default postCntrl;
