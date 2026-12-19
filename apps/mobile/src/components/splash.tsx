import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Image, StyleSheet, Text, View } from "react-native";
import { Colors, Fonts } from "@/constants/theme";
import { HERO_IMAGE } from "@/lib/product-images";

const LOGO = require("../../assets/images/logo.png");

/** Brand splash: berry field, round mark, bowl resting on a cream table. */
export function SplashOverlay({ ready = true }: { ready?: boolean }) {
  const opacity = useRef(new Animated.Value(1)).current;
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      Animated.timing(opacity, {
        toValue: 0,
        duration: 380,
        easing: Easing.bezier(0.32, 0.72, 0, 1),
        useNativeDriver: true,
      }).start(() => setVisible(false));
    }, 1100);
    return () => clearTimeout(timer);
  }, [ready, opacity]);

  if (!visible) return null;

  return (
    <Animated.View pointerEvents="none" style={[styles.wrap, { opacity }]}>
      <View style={styles.glowOne} />
      <View style={styles.glowTwo} />

      <View style={styles.brandWrap}>
        <View style={styles.logoTile}>
          <Image source={LOGO} style={styles.logo} resizeMode="contain" />
        </View>
        <Text style={styles.tagline}>Small batch · Portland, Oregon</Text>
      </View>

      <View style={styles.table} />
      <Image source={HERO_IMAGE} style={styles.hero} resizeMode="contain" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.berry,
    overflow: "hidden",
    zIndex: 100,
  },
  glowOne: {
    position: "absolute",
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: "rgba(255,255,255,0.07)",
    top: -120,
    right: -110,
  },
  glowTwo: {
    position: "absolute",
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: "rgba(255,255,255,0.05)",
    top: 120,
    left: -130,
  },
  brandWrap: {
    position: "absolute",
    top: "31%",
    left: 0,
    right: 0,
    alignItems: "center",
  },
  logoTile: {
    backgroundColor: "#fbf0e2",
    borderRadius: 30,
    paddingHorizontal: 22,
    paddingVertical: 18,
    marginBottom: 14,
  },
  logo: {
    width: 164,
    height: 149,
  },
  tagline: {
    fontFamily: Fonts.sansMedium,
    fontSize: 10.5,
    letterSpacing: 1.6,
    textTransform: "uppercase",
    color: "rgba(255,248,244,0.82)",
    marginTop: 7,
  },
  table: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 104,
    backgroundColor: Colors.cream,
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
  },
  hero: {
    position: "absolute",
    bottom: 42,
    alignSelf: "center",
    width: 330,
    height: 330,
  },
});
