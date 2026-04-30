import mongoose from 'mongoose';

mongoose.set('bufferCommands', false);

const connectDB = async (): Promise<boolean> => {
  try {
    const mongoURI = process.env.MONGODB_URI || 'mongodb://localhost:27017/aura-auction';
    await mongoose.connect(mongoURI, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log('MongoDB connected successfully');
    return true;
  } catch (error) {
    void error;
    console.warn('MongoDB is unavailable; API routes that need persistence may fail until MONGODB_URI is configured.');
    return false;
  }
};

export default connectDB;
