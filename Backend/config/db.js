import mongoose from "mongoose";

const configDb = async () => {
    try {
        const db = await mongoose.connect(process.env.DB_URL)
        console.log("connected to db", db.connection.name)
    } catch (err) {
        console.error("Could not connect to the database:", err.message)
        process.exit(1)
    }
}

export default configDb
