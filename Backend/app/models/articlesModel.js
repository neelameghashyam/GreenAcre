import { Schema,model } from "mongoose";

const articleSchema = new Schema({
    user:Schema.Types.ObjectId,
    // Ordered image paths (/api/image/<id>); the first one is the cover.
    images:{ type: [String], default: [] },
    // Old single image path, kept until existing records are migrated.
    file:String,
    title:String,
    body:String,
    category:String
},{timestamps:true})

const Article=model('Article',articleSchema)

export default Article