import BackgroundService from 'react-native-background-actions';
import BackgroundFetch from 'react-native-background-fetch';
import { SyncService } from './SyncService';
import { Platform } from 'react-native';

const sleep = (time) => new Promise((resolve) => setTimeout(() => resolve(), time));

// --- Android Specific Task ---
const veryIntensiveTask = async (taskDataArguments) => {
    const { delay } = taskDataArguments;
    await new Promise(async (resolve) => {
        // Keep the service alive and loop
        for (let i = 0; BackgroundService.isRunning(); i++) {
            await SyncService.syncImages();
            await sleep(delay);
        }
    });
};

const options = {
    taskName: 'GalleryBackup',
    taskTitle: 'Backing up Gallery',
    taskDesc: 'Your memories are being secured.',
    taskIcon: {
        name: 'ic_launcher',
        type: 'mipmap',
    },
    color: '#ff00ff',
    linkingURI: 'yourSchemeHere://chat/jane', // Optional
    parameters: {
        delay: 15000, // Check every 15 seconds (Aggressive)
    },
};

export const BackgroundManager = {
    start: async () => {
        if (Platform.OS === 'android') {
            await BackgroundService.start(veryIntensiveTask, options);
            console.log("Android Background Service Started");
        } else {
            // iOS Implementation using Background Fetch
            // iOS will decide when to run this (usually every 15-60 mins)
            BackgroundFetch.configure({
                minimumFetchInterval: 15
            }, async (taskId) => {
                console.log("[BackgroundFetch] taskId: ", taskId);
                await SyncService.syncImages();
                BackgroundFetch.finish(taskId);
            }, (error) => {
                console.error("[BackgroundFetch] failed: ", error);
            });
        }
    },

    stop: async () => {
        if (Platform.OS === 'android') {
            await BackgroundService.stop();
        }
    }
};