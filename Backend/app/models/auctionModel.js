import { Schema,model } from "mongoose";

const auctionSchema=new Schema({
    user:Schema.Types.ObjectId,
    title:String,
    description:String,
    // Ordered image paths (/api/image/<id>); the first one is the cover.
    images:{ type: [String], default: [] },
    // Old single image path, kept until existing records are migrated.
    file:String,
    category:String,
    startDate:Date,
    endDate:Date,
    startBid:Number,
    finalBid:Number,
    bidderName:String,
    winner:Schema.Types.ObjectId,
    approved:{
        type: Boolean,
        default: false 
      }

},{timestamps:true})

const Auction=model('Auction',auctionSchema)

export default Auction