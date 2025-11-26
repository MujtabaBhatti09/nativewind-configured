import { CameraRoll } from "@react-native-camera-roll/camera-roll";
import AsyncStorage from '@react-native-async-storage/async-storage';
import storage from '@react-native-firebase/storage';
import { Platform } from 'react-native';

// Mock configuration for Supabase/Custom API if needed
const STORAGE_BUCKET = 'user-backups';

export const SyncService = {
  
  /**
   * 1. Scans device for latest images
   * 2. Filters out images already uploaded
   * 3. Uploads new images
   */
  syncImages: async () => {
    console.log('Starting Sync Process...');
    
    try {
      // 1. Fetch latest photos from device
      const photos = await CameraRoll.getPhotos({
        first: 50, // Adjust batch size
        assetType: 'Photos',
      });

      const assets = photos.edges.map(edge => edge.node);
      
      // 2. Check processed log
      const processedIds = JSON.parse(await AsyncStorage.getItem('processed_ids') || '[]');

      // 3. Filter new images
      const newImages = assets.filter(asset => !processedIds.includes(asset.image.uri));

      if (newImages.length === 0) {
        console.log('No new images to upload.');
        return;
      }

      // 4. Upload Loop
      for (const asset of newImages) {
        await SyncService.uploadImage(asset);
        
        // Mark as processed locally
        processedIds.push(asset.image.uri);
        await AsyncStorage.setItem('processed_ids', JSON.stringify(processedIds));
      }
      
    } catch (error) {
      console.error("Sync failed:", error);
    }
  },

  uploadImage: async (asset) => {
    const { uri, filename } = asset.image;
    const uploadUri = Platform.OS === 'ios' ? uri.replace('file://', '') : uri;
    
    // Generate a unique remote path
    const remotePath = `${STORAGE_BUCKET}/${Date.now()}_${filename || 'image.jpg'}`;

    console.log(`Uploading ${filename}...`);

    try {
      // Firebase Storage Example
      const reference = storage().ref(remotePath);
      await reference.putFile(uploadUri);
      console.log(`Upload Success: ${filename}`);
    } catch (err) {
      console.error(`Upload Error for ${filename}:`, err);
      // Ideally, add to a "retry queue" here
    }
  }
};