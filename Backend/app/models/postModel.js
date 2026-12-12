import { Schema, model } from 'mongoose' 

const postSchema=new Schema({
    user:Schema.Types.ObjectId,
    type:String,
    propertyType:String,
    // Ordered image paths (/api/image/<id>); the first one is the cover.
    images:{ type: [String], default: [] },
    // Old single image path, kept until existing records are migrated.
    file:String,
    mapLocation:Array,
    description:String,
    state:String,
    city:String,
    pincode:Number,
    address:String,
    area:Number,
    unitMeasurement:String,
    ownerShip:String,
    price:Number,
    approved:{
        type: Boolean,
        default: false 
      },
    views:{
      type: Number,
      default: 0
    }
},{timestamps:true})

const Post=model ('Post',postSchema)

export default Post