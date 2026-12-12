import Article from "../models/articlesModel.js";
import { rejectIfInvalid, pick, assignDefined } from "../utils/helpers.js";
import { MAX_ARTICLE_IMAGES, saveWithImages, removeImages, currentImages } from "../utils/images.js";

const articleCntrl = {};

const EDITABLE_FIELDS = ['title', 'body', 'category'];

// Create an article (admin / moderator - enforced by the route)
articleCntrl.create = async (req, res) => {
    if (rejectIfInvalid(req, res)) return;

    const article = new Article({ ...pick(req.body, EDITABLE_FIELDS), user: req.userId });
    await saveWithImages(article, req, MAX_ARTICLE_IMAGES);
    res.status(201).json(article);
};

// Edit an article (admin / moderator - enforced by the route)
articleCntrl.edit = async (req, res) => {
    if (rejectIfInvalid(req, res)) return;

    const article = await Article.findById(req.params.id);
    if (!article) {
        return res.status(404).json({ error: "Article not found" });
    }

    assignDefined(article, req.body, EDITABLE_FIELDS);
    await saveWithImages(article, req, MAX_ARTICLE_IMAGES);
    res.status(200).json("Article edited successfully");
};

// Delete an article (admin / moderator - enforced by the route)
articleCntrl.delete = async (req, res) => {
    const article = await Article.findByIdAndDelete(req.params.id);
    if (!article) {
        return res.status(404).json({ error: "Article not found" });
    }
    await removeImages(currentImages(article));
    res.status(200).json("Article deleted successfully");
};

// Get all articles
articleCntrl.getAll = async (req, res) => {
    const articles = await Article.find();
    res.status(200).json(articles);
};

// Get a single article by ID
articleCntrl.getArticle = async (req, res) => {
    const article = await Article.findById(req.params.id);
    if (!article) {
        return res.status(404).json({ error: "Article not found" });
    }
    res.status(200).json(article);
};

export default articleCntrl;
