import { StyleSheet, Text, View, type ColorValue } from "react-native";

interface IconProps {
  color?: ColorValue;
  size?: number;
}

/** Minimal line icons drawn with Views so the app needs no icon font. */
const STROKE = 1.5;

export function HomeIcon({ color = "#FFFFFF", size = 22 }: IconProps) {
  const stroke = STROKE;
  return (
    <View style={{ width: size, height: size }}>
      <View
        style={{
          position: "absolute",
          top: size * 0.28,
          left: 0,
          width: size * 0.59,
          height: stroke,
          backgroundColor: color,
          borderRadius: 2,
          transform: [{ rotate: "-45deg" }],
        }}
      />
      <View
        style={{
          position: "absolute",
          top: size * 0.28,
          left: size * 0.415,
          width: size * 0.59,
          height: stroke,
          backgroundColor: color,
          borderRadius: 2,
          transform: [{ rotate: "45deg" }],
        }}
      />
      <View
        style={{
          position: "absolute",
          bottom: size * 0.1,
          left: size * 0.25,
          width: size * 0.5,
          height: size * 0.42,
          borderLeftWidth: stroke,
          borderRightWidth: stroke,
          borderBottomWidth: stroke,
          borderColor: color,
          borderBottomLeftRadius: 3,
          borderBottomRightRadius: 3,
        }}
      />
    </View>
  );
}

export function GridIcon({ color = "#FFFFFF", size = 22 }: IconProps) {
  const cell = size * 0.33;
  return (
    <View
      style={{
        width: size,
        height: size,
        padding: size * 0.09,
        flexDirection: "row",
        flexWrap: "wrap",
        alignContent: "space-between",
        justifyContent: "space-between",
      }}
    >
      {[0, 1, 2, 3].map((index) => (
        <View
          key={index}
          style={{
            width: cell,
            height: cell,
            borderWidth: STROKE,
            borderColor: color,
            borderRadius: 3,
          }}
        />
      ))}
    </View>
  );
}

export function OrdersIcon({ color = "#FFFFFF", size = 22 }: IconProps) {
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <View
        style={{
          width: size * 0.64,
          height: size * 0.84,
          borderWidth: STROKE,
          borderColor: color,
          borderRadius: 4,
          paddingHorizontal: size * 0.11,
          justifyContent: "center",
          gap: size * 0.1,
        }}
      >
        <View style={{ height: STROKE, borderRadius: 2, backgroundColor: color }} />
        <View style={{ height: STROKE, borderRadius: 2, backgroundColor: color }} />
        <View
          style={{
            height: STROKE,
            width: "60%",
            borderRadius: 2,
            backgroundColor: color,
            alignSelf: "flex-start",
          }}
        />
      </View>
    </View>
  );
}

export function SearchIcon({ color = "#FFFFFF", size = 22 }: IconProps) {
  const ring = size * 0.62;
  return (
    <View style={{ width: size, height: size }}>
      <View
        style={{
          position: "absolute",
          top: size * 0.06,
          left: size * 0.06,
          width: ring,
          height: ring,
          borderRadius: ring / 2,
          borderWidth: STROKE,
          borderColor: color,
        }}
      />
      <View
        style={{
          position: "absolute",
          right: size * 0.1,
          bottom: size * 0.12,
          width: STROKE,
          height: size * 0.34,
          backgroundColor: color,
          borderRadius: 2,
          transform: [{ rotate: "-45deg" }],
        }}
      />
    </View>
  );
}

export function HeartIcon({
  color = "#4a1230",
  size = 22,
  filled = false,
}: IconProps & { filled?: boolean }) {
  return (
    <Text style={{ fontSize: size, lineHeight: size * 1.15, color }}>
      {filled ? "♥" : "♡"}
    </Text>
  );
}

export function UserIcon({ color = "#FFFFFF", size = 22 }: IconProps) {
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <View
        style={{
          width: size * 0.36,
          height: size * 0.36,
          borderRadius: size,
          borderWidth: STROKE,
          borderColor: color,
          marginBottom: 2,
        }}
      />
      <View
        style={{
          width: size * 0.7,
          height: size * 0.32,
          borderWidth: STROKE,
          borderBottomWidth: 0,
          borderColor: color,
          borderTopLeftRadius: size,
          borderTopRightRadius: size,
        }}
      />
    </View>
  );
}

export function CartIcon({ color = "#FFFFFF", size = 20 }: IconProps) {
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <View
        style={{
          width: size * 0.46,
          height: size * 0.3,
          borderWidth: STROKE,
          borderBottomWidth: 0,
          borderColor: color,
          borderTopLeftRadius: size,
          borderTopRightRadius: size,
          marginBottom: -1,
        }}
      />
      <View
        style={{
          width: size * 0.82,
          height: size * 0.5,
          borderWidth: STROKE,
          borderColor: color,
          borderRadius: 4,
        }}
      />
    </View>
  );
}

export function BackIcon({ color = "#4a1230", size = 20 }: IconProps) {
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <View
        style={{
          width: size * 0.46,
          height: size * 0.46,
          borderLeftWidth: STROKE + 0.2,
          borderBottomWidth: STROKE + 0.2,
          borderColor: color,
          transform: [{ rotate: "45deg" }],
          marginLeft: 4,
          borderRadius: 1,
        }}
      />
    </View>
  );
}

export function PlusIcon({ color = "#FFFFFF", size = 16 }: IconProps) {
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <View
        style={{ position: "absolute", width: size, height: 2, backgroundColor: color, borderRadius: 2 }}
      />
      <View
        style={{ position: "absolute", width: 2, height: size, backgroundColor: color, borderRadius: 2 }}
      />
    </View>
  );
}

export function MenuIcon({ color = "#4a1230", size = 20 }: IconProps) {
  return (
    <View style={{ width: size, height: size, justifyContent: "center", gap: size * 0.2 }}>
      {[0.9, 0.62, 0.9].map((width, index) => (
        <View
          key={index}
          style={{
            width: size * width,
            height: 2.2,
            borderRadius: 2,
            backgroundColor: color,
          }}
        />
      ))}
    </View>
  );
}

export function ArrowIcon({ color = "#FFFFFF", size = 14 }: IconProps) {
  const stroke = STROKE + 0.1;
  return (
    <View style={{ width: size, height: size, justifyContent: "center" }}>
      <View
        style={{
          width: size * 0.82,
          height: stroke,
          backgroundColor: color,
          borderRadius: 2,
        }}
      />
      <View
        style={{
          position: "absolute",
          right: size * 0.06,
          width: size * 0.4,
          height: size * 0.4,
          borderTopWidth: stroke,
          borderRightWidth: stroke,
          borderColor: color,
          transform: [{ rotate: "45deg" }],
        }}
      />
    </View>
  );
}

export function MinusIcon({ color = "#c2385f", size = 12 }: IconProps) {
  return (
    <View
      style={{
        width: size,
        height: STROKE + 0.1,
        borderRadius: 2,
        backgroundColor: color,
      }}
    />
  );
}

export function CheckIcon({ color = "#FFFFFF", size = 12 }: IconProps) {
  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
        transform: [{ rotate: "45deg" }],
      }}
    >
      <View
        style={{
          width: size * 0.5,
          height: size * 0.9,
          borderRightWidth: 2,
          borderBottomWidth: 2,
          borderColor: color,
          marginTop: -size * 0.2,
          marginLeft: -size * 0.05,
        }}
      />
    </View>
  );
}

export const iconStyles = StyleSheet.create({});
