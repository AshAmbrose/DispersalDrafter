import fallbackConfig from '../../firebase-applet-config.json';

/**
 * Firebase web app configuration.
 *
 * Values come from NEXT_PUBLIC_FIREBASE_* environment variables (see .env.example). If the required
 * ones (project ID, API key, app ID) are not all set, this falls back to the committed
 * firebase-applet-config.json, which is what Google AI Studio uses.
 *
 * Next.js only inlines NEXT_PUBLIC_* variables into the browser bundle when they are referenced
 * with a literal `process.env.NAME`, so each one is spelled out below instead of looped over.
 * They are baked in at build time: restart `npm run dev` or rebuild after changing them.
 */
const env = {
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  firestoreDatabaseId: process.env.NEXT_PUBLIC_FIREBASE_FIRESTORE_DATABASE_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

const hasEnvConfig = Boolean(env.projectId && env.appId && env.apiKey);

export const firebaseConfig = hasEnvConfig
  ? {
      projectId: env.projectId as string,
      appId: env.appId as string,
      apiKey: env.apiKey as string,
      authDomain: env.authDomain || `${env.projectId}.firebaseapp.com`,
      // "(default)" is the id of the default Firestore database.
      firestoreDatabaseId: env.firestoreDatabaseId || '(default)',
      storageBucket: env.storageBucket || '',
      messagingSenderId: env.messagingSenderId || '',
      measurementId: env.measurementId || '',
    }
  : fallbackConfig;

export default firebaseConfig;
