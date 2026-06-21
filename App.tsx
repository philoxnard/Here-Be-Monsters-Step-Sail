import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Platform, StyleSheet, View } from 'react-native';
import MainMenuScreen from './src/screens/MainMenuScreen';
import HomeScreen from './src/screens/HomeScreen';
import BattleScreen from './src/screens/BattleScreen';
import CrewScreen from './src/screens/CrewScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import ShopScreen from './src/screens/ShopScreen';
import CollectionScreen from './src/screens/CollectionScreen';
import HowToPlayScreen from './src/screens/HowToPlayScreen';
import { Pirate } from './src/types/pirate';
import { ShipDef } from './src/types/ship';

export type RootStackParamList = {
  MainMenu: undefined;
  Home: undefined;
  Battle: { enemyCrew: Pirate[]; enemyShipId: string; enemyShipDef?: ShipDef; isTutorial?: boolean };
  Crew: undefined;
  Collection: undefined;
  Profile: undefined;
  Shop: undefined;
  HowToPlay: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

function AppContent() {
  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: '#1a1a2e' },
        }}
      >
        <Stack.Screen name="MainMenu" component={MainMenuScreen} />
        <Stack.Screen name="Home" component={HomeScreen} />
        <Stack.Screen name="Battle" component={BattleScreen} />
        <Stack.Screen name="Crew" component={CrewScreen} />
        <Stack.Screen name="Collection" component={CollectionScreen} />
        <Stack.Screen name="Profile" component={ProfileScreen} />
        <Stack.Screen name="Shop" component={ShopScreen} />
        <Stack.Screen name="HowToPlay" component={HowToPlayScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  if (Platform.OS === 'web') {
    return (
      <View style={webStyles.outerContainer}>
        <View style={webStyles.phoneFrame}>
          <AppContent />
        </View>
      </View>
    );
  }
  return <AppContent />;
}

const webStyles = StyleSheet.create({
  outerContainer: {
    flex: 1,
    backgroundColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  phoneFrame: {
    width: 390,
    height: 844,
    maxHeight: '100vh' as any,
    overflow: 'hidden',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#333',
  },
});
