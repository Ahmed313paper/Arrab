const config = {
  appId: 'com.mirva.arrab',
  appName: 'ARRAB',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      launchShowDuration: 900,
      backgroundColor: '#9D174D',
      showSpinner: false,
    },
    StatusBar: {
      backgroundColor: '#9D174D',
      style: 'LIGHT',
    },
    Keyboard: {
      resize: 'native',
      resizeOnFullScreen: true,
    },
  },
};

export default config;
