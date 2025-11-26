import RNFS from 'react-native-fs';
import { CameraRoll } from '@react-native-camera-roll/camera-roll';
import { Platform } from 'react-native';

const PRIVATE_FOLDER = `${RNFS.DocumentDirectoryPath}/PrivateVault`;

export const FileSystemService = {
  
  init: async () => {
    try {
      const exists = await RNFS.exists(PRIVATE_FOLDER);
      if (!exists) {
        await RNFS.mkdir(PRIVATE_FOLDER);
      }
    } catch (err) {
      console.warn("FileSystem init failed (expected in web preview):", err);
    }
  },

  moveToPrivateGallery: async (sourceUri, filename) => {
    const destPath = `${PRIVATE_FOLDER}/${filename}`;
    
    try {
      // Copy to private app storage
      await RNFS.copyFile(sourceUri, destPath);

      // Delete from public gallery (System will prompt user)
      await CameraRoll.deletePhotos([sourceUri]);
      
      return destPath;
    } catch (error) {
      console.error("Move to private failed:", error);
      throw error;
    }
  },

  getPrivateImages: async () => {
    try {
        const result = await RNFS.readDir(PRIVATE_FOLDER);
        return result
            .filter(item => item.isFile())
            .sort((a, b) => b.mtime - a.mtime);
    } catch (e) {
        return [];
    }
  }
};