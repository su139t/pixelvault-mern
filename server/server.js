import dotenv from 'dotenv';

dotenv.config({ path: '../.env' });
dotenv.config();
const { default: app } = await import('./app.js');
const { connectToDatabase } = await import('./config/db.js');

const port = Number(process.env.PORT || 5000);

app.listen(port, '0.0.0.0', () => console.log(`PixelVault API listening on http://localhost:${port}`));
connectToDatabase().then(() => console.log('PixelVault connected to MongoDB.')).catch((error) => {
  console.error('PixelVault could not connect to MongoDB; the API will retry on the next request.', error);
});
