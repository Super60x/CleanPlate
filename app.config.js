module.exports = {
  expo: {
    name: "Clean Plate",
    slug: "CleanPlate",
    version: "2.0.0",
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "light",
    scheme: "cleanplate",
    newArchEnabled: true,
    splash: {
      image: "./assets/splash-icon.png",
      resizeMode: "contain",
      backgroundColor: "#FAFBF9",
    },
    ios: {
      supportsTablet: false,
      bundleIdentifier: "com.cleanplateai.app",
      infoPlist: {
        ITSAppUsesNonExemptEncryption: false,
      },
    },
    android: {
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-icon.png",
        backgroundColor: "#22B35E",
      },
      edgeToEdgeEnabled: true,
      package: "com.cleanplateai.app",
    },
    plugins: [
      "expo-router",
      "expo-secure-store",
      "expo-localization",
      [
        "expo-image-picker",
        {
          photosPermission: "Allow Clean Plate to access your photos to scan restaurant menus.",
          cameraPermission: "Allow Clean Plate to take photos of restaurant menus.",
          microphonePermission: false,
        },
      ],
    ],
    extra: {
      router: {},
      eas: {
        projectId: "841acbbb-9ed2-4088-b3a5-88f92538a9b0",
      },
    },
    owner: "super60",
  },
};
