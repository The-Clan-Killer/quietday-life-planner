const config = {
  appId: 'app.quietday.planner',
  appName: 'QuietDay',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    LocalNotifications: {
      iconColor: '#4f46e5',
      sound: 'default',
    },
  },
};

export default config;
