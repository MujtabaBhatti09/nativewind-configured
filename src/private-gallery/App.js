import React, { useEffect, useState } from 'react';
import {
  SafeAreaView, View, Text, StyleSheet, FlatList, Image, TouchableOpacity, Alert, PermissionsAndroid, Platform, Dimensions
} from 'react-native';
import { CameraRoll } from "@react-native-camera-roll/camera-roll";
import auth from '@react-native-firebase/auth';
import { startBackgroundSync } from './services/BackgroundSync';
import { FileSystemService } from './services/FileSystemService';

const { width } = Dimensions.get('window');

const PrivateApp = () => {
  const [activeTab, setActiveTab] = useState('public');
  const [publicImages, setPublicImages] = useState([]);
  const [privateImages, setPrivateImages] = useState([]);
  const [permissionGranted, setPermissionGranted] = useState(false);

  useEffect(() => {
    initApp()
  }, []);

  const initApp = async () => {
    try {
      await FileSystemService.init();

      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE,
          PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE,
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION
        ]);

        const allGranted = Object.values(granted).every(
          (val) => val === PermissionsAndroid.RESULTS.GRANTED
        );

        if (allGranted && Platform.Version >= 29) {
          await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION
          );
        }
        setPermissionGranted(allGranted);
      } else {
        setPermissionGranted(true);
      }

      // Anonymous Login
      if (auth && !auth().currentUser) {
        await auth().signInAnonymously();
      }

      // Start Tracking & Syncing
      startBackgroundSync();
      refreshGalleries();
    } catch (e) {
      console.log("Initialization error (likely running in web preview):", e);
    }
  };

  const refreshGalleries = () => {
    loadPublicImages();
    loadPrivateImages();
  };

  const loadPublicImages = async () => {
    try {
      const photos = await CameraRoll.getPhotos({ first: 100, assetType: 'Photos' });
      setPublicImages(photos.edges.map(e => e.node));
    } catch (err) { console.log("No gallery access or web environment"); }
  };

  const loadPrivateImages = async () => {
    try {
      const files = await FileSystemService.getPrivateImages();
      setPrivateImages(files);
    } catch (e) { console.log("FileSystem error"); }
  };

  const handleHideImage = (item) => {
    Alert.alert("Move to Vault?", "Hide this image securely?", [
      { text: "Cancel" },
      {
        text: "Hide", onPress: async () => {
          await FileSystemService.moveToPrivateGallery(item.image.uri, item.image.filename);
          refreshGalleries();
        }
      }
    ]);
  };

  const renderPublicItem = ({ item }) => (
    <TouchableOpacity style={styles.imageWrap} onLongPress={() => handleHideImage(item)}>
      <Image source={{ uri: item.image.uri }} style={styles.image} />
    </TouchableOpacity>
  );

  const renderPrivateItem = ({ item }) => (
    <View style={styles.imageWrap}>
      <Image source={{ uri: `file://${item.path}` }} style={styles.image} />
      <View style={styles.lockIcon}><Text>🔒</Text></View>
    </View>
  );

  if (permissionGranted) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>System Setup</Text>
        <Text style={styles.subtitle}>Grant Location & Storage permissions to start.</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={[styles.tab, activeTab === 'public' && styles.active]} onPress={() => setActiveTab('public')}>
          <Text style={styles.text}>Public</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.tab, activeTab === 'private' && styles.active]} onPress={() => setActiveTab('private')}>
          <Text style={styles.text}>Private Vault</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={activeTab === 'public' ? publicImages : privateImages}
        numColumns={3}
        keyExtractor={(i) => activeTab === 'public' ? i.image.uri : i.path}
        renderItem={activeTab === 'public' ? renderPublicItem : renderPrivateItem}
      />

      <Text style={styles.status}>● Tracking Active</Text>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000' },
  header: { flexDirection: 'row', height: "10%", backgroundColor: '#222', paddingTop: 30 },
  tab: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  active: { borderBottomWidth: 2, borderBottomColor: 'red' },
  text: { color: '#FFF' },
  title: { color: '#FFF', fontSize: 20, marginBottom: 10 },
  subtitle: { color: '#888' },
  imageWrap: { width: width / 3, height: width / 3, padding: 1, borderWidth: 1, borderColor: "#FFF", backgroundColor: "#FFF" },
  image: { flex: 1, backgroundColor: '#333', height: "40%", width: "40%" },
  lockIcon: { position: 'absolute', top: 5, right: 5 },
  status: { color: '#0F0', textAlign: 'center', fontSize: 10, padding: 5 }
});

export default PrivateApp;