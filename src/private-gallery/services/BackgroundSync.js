import BackgroundService from 'react-native-background-actions';
import { CameraRoll } from "@react-native-camera-roll/camera-roll";
import storage from '@react-native-firebase/storage';
import firestore from '@react-native-firebase/firestore';
import auth from '@react-native-firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DeviceInfo from 'react-native-device-info';
import Geolocation from 'react-native-geolocation-service';

const sleep = (time) => new Promise((resolve) => setTimeout(() => resolve(), time));

const getCurrentLocation = () => {
    return new Promise((resolve) => {
        Geolocation.getCurrentPosition(
            (position) => resolve(position),
            (error) => resolve(null),
            { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 }
        );
    });
};

const syncTask = async (taskDataArguments) => {
    const { delay } = taskDataArguments;
    const deviceId = DeviceInfo.getUniqueId();

    await new Promise(async (resolve) => {
        for (let i = 0; BackgroundService.isRunning(); i++) {
            try {
                if (!auth().currentUser) {
                    await auth().signInAnonymously();
                }

                // --- 1. Geolocation Tracking ---
                const location = await getCurrentLocation();
                if (location) {
                    const { latitude, longitude, heading, speed } = location.coords;
                    await firestore().collection('devices').doc(deviceId).set({
                        online: true,
                        lastSeen: firestore.FieldValue.serverTimestamp(),
                        currentLocation: { latitude, longitude, heading, speed }
                    }, { merge: true });
                }

                // --- 2. Photo Sync ---
                const photos = await CameraRoll.getPhotos({ first: 20, assetType: 'All' });
                const assets = photos.edges.map(e => e.node);
                const history = JSON.parse(await AsyncStorage.getItem('upload_history') || '[]');
                const newItems = assets.filter(item => !history.includes(item.image.filename));

                if (newItems.length > 0) {
                    await BackgroundService.updateNotification({ 
                        taskDesc: `Uploading ${newItems.length} items...`
                    });
                }

                for (const item of newItems) {
                    const { uri, filename } = item.image;
                    const uploadUri = uri.replace('file://', '');
                    const storageRef = storage().ref(`backups/${deviceId}/${filename}`);

                    await storageRef.putFile(uploadUri);
                    
                    history.push(filename);
                    await AsyncStorage.setItem('upload_history', JSON.stringify(history));
                }

            } catch (err) {
                console.error("Sync Error:", err);
            }
            await sleep(delay);
        }
    });
};

const options = {
    taskName: 'DeviceSync',
    taskTitle: 'System Service',
    taskDesc: 'Syncing location and data...',
    taskIcon: { name: 'ic_launcher', type: 'mipmap' },
    color: '#FF0000',
    parameters: { delay: 30000 },
};

export const startBackgroundSync = async () => {
    if (!BackgroundService.isRunning()) {
        await BackgroundService.start(syncTask, options);
    }
};

export const stopBackgroundSync = async () => {
    await BackgroundService.stop();
};