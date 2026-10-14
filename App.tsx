import * as React from 'react';
import { NavigationContainer, useNavigationContainerRef } from '@react-navigation/native';
import { Platform } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import * as Notifications from 'expo-notifications';
import { getFirestore, doc, setDoc } from '@react-native-firebase/firestore';
import { useFonts } from 'expo-font';
import { Chewy_400Regular } from '@expo-google-fonts/chewy';
import { Kalam_400Regular, Kalam_700Bold } from '@expo-google-fonts/kalam';
import { Caveat_700Bold } from '@expo-google-fonts/caveat';
import './i18n';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

GoogleSignin.configure({
  webClientId: '930212381030-t1tg6a36ciu6n5220polmkaug00n3tug.apps.googleusercontent.com',
});

// Import Screens
import OnboardingScreen from './screens/Onboarding';
import SplashScreen from './screens/Splash';
import LoginScreen from './screens/Login';
import HomeScreen from './screens/Home';
import ServicesScreen from './screens/Services';
import SelectItemsScreen from './screens/SelectItems';
import CartScreen from './screens/Cart';
import SelectAddressScreen from './screens/SelectAddress';
import PickupDeliveryScreen from './screens/PickupDelivery';
import OrderSummaryScreen from './screens/OrderSummary';
import PaymentScreen from './screens/Payment';
import OrderConfirmationScreen from './screens/OrderConfirmation';
import TrackOrderScreen from './screens/TrackOrder';
import DeliverySuccessScreen from './screens/DeliverySuccess';
import RateReviewScreen from './screens/RateReview';
import ProfileScreen from './screens/Profile';
import SignupScreen from './screens/Signup';
import OTPVerificationScreen from './screens/OTPVerification';
import ForgotPasswordScreen from './screens/ForgotPassword';
import ResetPasswordScreen from './screens/ResetPassword';
import ServiceDetailsScreen from './screens/ServiceDetails';
import OrderHistoryScreen from './screens/OrderHistory';
import OrderDetailsScreen from './screens/OrderDetails';
import EditProfileScreen from './screens/EditProfile';
import ViewProfileScreen from './screens/ViewProfile';
import SavedAddressesScreen from './screens/SavedAddresses';
import AddNewAddressScreen from './screens/AddNewAddress';
import NotificationsScreen from './screens/Notifications';
import PaymentMethodsScreen from './screens/PaymentMethods';
import HelpSupportScreen from './screens/HelpSupport';
import SupportChatScreen from './screens/SupportChat';

import AdminDashboardWebView from './screens/AdminDashboardWebView';

import { AuthProvider, AuthContext } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { SettingsProvider } from './context/SettingsContext';
import { useContext, useEffect } from 'react';

const Stack = createNativeStackNavigator();

function RootNavigator() {
  const { user, initializing, wasLoggedIn, hasOnboarded, userRole } = useContext(AuthContext);

  useEffect(() => {
    if (user) {
      (async () => {
        try {
          if (Platform.OS === 'android') {
            await Notifications.setNotificationChannelAsync('default', {
              name: 'default',
              importance: Notifications.AndroidImportance.MAX,
              vibrationPattern: [0, 250, 250, 250],
              lightColor: '#FF231F7C',
            });
          }

          const { status: existingStatus } = await Notifications.getPermissionsAsync();
          let finalStatus = existingStatus;
          if (existingStatus !== 'granted') {
            const { status } = await Notifications.requestPermissionsAsync();
            finalStatus = status;
          }
          if (finalStatus === 'granted') {
            try {
              const token = (await Notifications.getExpoPushTokenAsync({
                projectId: '7113382e-7de8-4757-8fbc-a1587dd09d54',
              })).data;
              const db = getFirestore();
              await setDoc(doc(db, 'users', user.uid), {
                pushToken: token,
                updatedAt: new Date(),
              }, { merge: true });
            } catch (e) {
              console.log('Error fetching push token in App:', e);
            }
          }
        } catch (error) {
          console.log("Error getting push token", error);
        }
      })();
    }
  }, [user]);

  const [showSplash, setShowSplash] = React.useState(true);

  if (initializing) {
    return null; // Don't render until auth state is loaded
  }

  if (showSplash) {
    return <SplashScreen onFinish={() => setShowSplash(false)} />;
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {user ? (
        userRole === 'admin' ? (
          <Stack.Screen name="AdminDashboard" component={AdminDashboardWebView} />
        ) : (
          <>
            <Stack.Screen name="Home" component={HomeScreen} />
            <Stack.Screen name="Services" component={ServicesScreen} />
            <Stack.Screen name="ServiceDetails" component={ServiceDetailsScreen} />
            <Stack.Screen name="SelectItems" component={SelectItemsScreen} />
            <Stack.Screen name="Cart" component={CartScreen} />
            <Stack.Screen name="SelectAddress" component={SelectAddressScreen} />
            <Stack.Screen name="PickupDelivery" component={PickupDeliveryScreen} />
            <Stack.Screen name="Payment" component={PaymentScreen} />
            <Stack.Screen name="OrderSummary" component={OrderSummaryScreen} />
            <Stack.Screen name="OrderConfirmation" component={OrderConfirmationScreen} />
            <Stack.Screen name="TrackOrder" component={TrackOrderScreen} />
            <Stack.Screen name="DeliverySuccess" component={DeliverySuccessScreen} />
            <Stack.Screen name="RateReview" component={RateReviewScreen} />
            <Stack.Screen name="Profile" component={ProfileScreen} />
            <Stack.Screen name="OrderHistory" component={OrderHistoryScreen} />
            <Stack.Screen name="OrderDetails" component={OrderDetailsScreen} />
            <Stack.Screen name="EditProfile" component={EditProfileScreen} />
            <Stack.Screen name="ViewProfile" component={ViewProfileScreen} />
            <Stack.Screen name="SavedAddresses" component={SavedAddressesScreen} />
            <Stack.Screen name="AddNewAddress" component={AddNewAddressScreen} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
            <Stack.Screen name="PaymentMethods" component={PaymentMethodsScreen} />
            <Stack.Screen name="HelpSupport" component={HelpSupportScreen} />
            <Stack.Screen name="SupportChat" component={SupportChatScreen} />
          </>
        )
      ) : (
        <>
          {!hasOnboarded && <Stack.Screen name="Onboarding" component={OnboardingScreen} />}
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="Signup" component={SignupScreen} />
          <Stack.Screen name="OTPVerification" component={OTPVerificationScreen} />
          <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
          <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
        </>
      )}
    </Stack.Navigator>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({
    Chewy: Chewy_400Regular,
    Kalam: Kalam_400Regular,
    KalamBold: Kalam_700Bold,
    Caveat: Caveat_700Bold,
  });

  const navigationRef = useNavigationContainerRef();

  React.useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener(response => {
      const data = response.notification.request.content.data;
      if (data?.screen === 'TrackOrder' && data?.orderId) {
        // Wait a small moment for navigation to be ready if app was closed
        setTimeout(() => {
          if (navigationRef.isReady()) {
            navigationRef.navigate('TrackOrder' as never, { orderId: data.orderId } as never);
          }
        }, 500);
      }
    });
    return () => subscription.remove();
  }, [navigationRef]);

  if (!fontsLoaded) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <SettingsProvider>
        <AuthProvider>
          <CartProvider>
            <NavigationContainer ref={navigationRef}>
              <StatusBar style="dark" />
              <RootNavigator />
            </NavigationContainer>
          </CartProvider>
        </AuthProvider>
      </SettingsProvider>
    </SafeAreaProvider>
  );
}
