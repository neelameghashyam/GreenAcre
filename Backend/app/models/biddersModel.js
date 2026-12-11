import { Schema,model } from "mongoose";

const biddersSchema=new Schema({
    user:Schema.Types.ObjectId,
    auction:Schema.Types.ObjectId,
    bid:Number,
    paid:{
        type: Boolean,
        default: false 
      }
},{timestamps:true})

biddersSchema.index({ auction: 1, bid: -1 })

const Bidder=model('Bidder',biddersSchema)

export default Bidder