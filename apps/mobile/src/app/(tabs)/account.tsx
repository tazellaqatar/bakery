import { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { loyaltyTier } from "@bakery/shared";
import { Colors, Fonts, Radius, Shadow, Shell } from "@/constants/theme";
import { useSession } from "@/context/session";
import { AppHeader } from "@/components/app-header";
import { Eyebrow } from "@/components/eyebrow";
import { PillButton } from "@/components/cta";
import { Screen } from "@/components/screen";

const POINT_RULES = [
  { number: "01", text: "1 point for every $1 spent on pickup orders" },
  { number: "02", text: "100 points = a free pastry" },
  { number: "03", text: "Points are added automatically at checkout" },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput placeholderTextColor={Colors.cocoaFaint} style={styles.input} {...props} />
    </View>
  );
}

type Mode = "signup" | "signin";

export default function AccountScreen() {
  const { customer, signIn, signUp, signOut, addAddress } = useSession();
  const [mode, setMode] = useState<Mode>("signup");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [street, setStreet] = useState("");
  const [city, setCity] = useState("Portland");
  const [zip, setZip] = useState("");
  const [instructions, setInstructions] = useState("");
  const [error, setError] = useState("");

  const [adding, setAdding] = useState(false);
  const [newAddress, setNewAddress] = useState({
    label: "",
    street: "",
    city: "Portland",
    zip: "",
    instructions: "",
  });
  const [addressError, setAddressError] = useState("");

  if (!customer) {
    const switchMode = (next: Mode) => {
      setMode(next);
      setError("");
    };

    const submit = () => {
      setError("");
      if (!EMAIL_RE.test(email.trim())) {
        setError("Enter a valid email address.");
        return;
      }
      if (mode === "signin") {
        signIn(email, name);
        return;
      }
      if (name.trim().length < 2) {
        setError("Enter your full name.");
        return;
      }
      if (phone.replace(/\D/g, "").length < 7) {
        setError("Enter a phone number we can reach you on.");
        return;
      }
      if (!street.trim()) {
        setError("Enter your street address.");
        return;
      }
      if (!city.trim()) {
        setError("Enter your city.");
        return;
      }
      if (!/^\d{5}$/.test(zip.trim())) {
        setError("Enter a 5-digit ZIP code.");
        return;
      }
      const result = signUp({
        name,
        email,
        phone,
        address: {
          label: "Home",
          street: street.trim(),
          city: city.trim(),
          zip: zip.trim(),
          instructions: instructions.trim() || undefined,
        },
      });
      if (result) setError(result);
    };

    return (
      <Screen>
        <AppHeader variant="brand" />
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Eyebrow>Loyalty club</Eyebrow>
          <Text style={styles.title}>
            {mode === "signup" ? "Join the cult." : "Welcome back."}
          </Text>
          <Text style={styles.subtitle}>
            {mode === "signup"
              ? "Create an account, save your delivery address, and collect points on every order."
              : "Sign in to collect points and keep your order history in one place."}
          </Text>

          <View style={styles.segment}>
            <Pressable
              onPress={() => switchMode("signup")}
              style={[styles.segmentItem, mode === "signup" && styles.segmentItemActive]}
              accessibilityRole="button"
              accessibilityLabel="Create account"
              accessibilityState={{ selected: mode === "signup" }}
            >
              <Text style={[styles.segmentText, mode === "signup" && styles.segmentTextActive]}>
                Create account
              </Text>
            </Pressable>
            <Pressable
              onPress={() => switchMode("signin")}
              style={[styles.segmentItem, mode === "signin" && styles.segmentItemActive]}
              accessibilityRole="button"
              accessibilityLabel="Sign in"
              accessibilityState={{ selected: mode === "signin" }}
            >
              <Text style={[styles.segmentText, mode === "signin" && styles.segmentTextActive]}>
                Sign in
              </Text>
            </Pressable>
          </View>

          <View style={styles.panelShell}>
            <View style={styles.panelCore}>
              {mode === "signup" && (
                <>
                  <Field
                    label="Full name"
                    value={name}
                    onChangeText={setName}
                    placeholder="Maya Chen"
                  />
                  <Field
                    label="Email"
                    value={email}
                    onChangeText={setEmail}
                    placeholder="you@example.com"
                    autoCapitalize="none"
                    keyboardType="email-address"
                  />
                  <Field
                    label="Phone"
                    value={phone}
                    onChangeText={setPhone}
                    placeholder="(503) 555-0100"
                    keyboardType="phone-pad"
                  />

                  <Text style={styles.formSection}>Delivery address</Text>
                  <Field
                    label="Street address"
                    value={street}
                    onChangeText={setStreet}
                    placeholder="Street and apartment"
                  />
                  <View style={styles.cityRow}>
                    <View style={{ flex: 1 }}>
                      <Field
                        label="City"
                        value={city}
                        onChangeText={setCity}
                        placeholder="Portland"
                      />
                    </View>
                    <View style={{ width: 96 }}>
                      <Field
                        label="ZIP"
                        value={zip}
                        onChangeText={setZip}
                        placeholder="97205"
                        keyboardType="number-pad"
                      />
                    </View>
                  </View>
                  <Field
                    label="Delivery instructions (optional)"
                    value={instructions}
                    onChangeText={setInstructions}
                    placeholder="Gate code, leave at door…"
                  />
                </>
              )}

              {mode === "signin" && (
                <>
                  <Field
                    label="Email"
                    value={email}
                    onChangeText={setEmail}
                    placeholder="you@example.com"
                    autoCapitalize="none"
                    keyboardType="email-address"
                  />
                  <Field
                    label="Name (optional)"
                    value={name}
                    onChangeText={setName}
                    placeholder="Maya Chen"
                  />
                </>
              )}

              {error !== "" && <Text style={styles.error}>{error}</Text>}

              <PillButton
                label={mode === "signup" ? "Create account" : "Sign in"}
                onPress={submit}
                style={{ alignSelf: "stretch", marginTop: 8 }}
              />
            </View>
          </View>

          <Pressable
            onPress={() => signIn("maya@example.com")}
            hitSlop={8}
            style={styles.demoLinkWrap}
            accessibilityRole="button"
          >
            <Text style={styles.demoLink}>Try the demo account (Maya, 120 points)</Text>
          </Pressable>
          <Text style={styles.hint}>Demo account only — no password, data stays on this device.</Text>
        </ScrollView>
      </Screen>
    );
  }

  const initials = customer.name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const tier = loyaltyTier(customer.points);
  const addresses = customer.addresses ?? [];

  const saveAddress = () => {
    setAddressError("");
    if (!newAddress.street.trim()) {
      setAddressError("Enter the street address.");
      return;
    }
    if (!newAddress.city.trim()) {
      setAddressError("Enter the city.");
      return;
    }
    if (!/^\d{5}$/.test(newAddress.zip.trim())) {
      setAddressError("Enter a 5-digit ZIP code.");
      return;
    }
    addAddress({
      label: newAddress.label.trim() || `Address ${addresses.length + 1}`,
      street: newAddress.street.trim(),
      city: newAddress.city.trim(),
      zip: newAddress.zip.trim(),
      instructions: newAddress.instructions.trim() || undefined,
    });
    setNewAddress({ label: "", street: "", city: "Portland", zip: "", instructions: "" });
    setAdding(false);
  };

  return (
    <Screen>
      <AppHeader variant="brand" />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.profileRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.profileName}>{customer.name}</Text>
            <Text style={styles.profileEmail}>{customer.email}</Text>
          </View>
          <Pressable
            onPress={signOut}
            hitSlop={8}
            style={({ pressed }) => [styles.signOut, pressed && { opacity: 0.7 }]}
            accessibilityRole="button"
          >
            <Text style={styles.link}>Sign out</Text>
          </Pressable>
        </View>

        {/* Loyalty card */}
        <View style={styles.loyaltyShell}>
          <View style={styles.loyaltyCore}>
            <View style={styles.pointsTop}>
              <View style={{ flex: 1 }}>
                <Eyebrow tone="light">Loyalty points</Eyebrow>
                <View style={styles.pointsValueRow}>
                  <Text style={styles.pointsValue}>{customer.points}</Text>
                  <Text style={styles.pointsUnit}>pts</Text>
                </View>
              </View>
              <View style={styles.tierPill}>
                <Text style={styles.tierEmoji}>{tier.current.emoji}</Text>
                <Text style={styles.tierName}>{tier.current.name}</Text>
              </View>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.round(tier.progress * 100)}%` }]} />
            </View>
            <Text style={styles.pointsHint}>
              {tier.next
                ? `${tier.next.minPoints - customer.points} points to ${tier.next.name}`
                : "Top tier reached"}{" "}
              · {tier.current.perk}
            </Text>
          </View>
        </View>

        {/* Saved delivery addresses */}
        <Text style={styles.rulesTitle}>Delivery addresses</Text>
        <View style={styles.panelShell}>
          <View style={styles.panelCore}>
            {addresses.length === 0 ? (
              <Text style={styles.emptyAddress}>
                No saved address yet. Add one here or at checkout.
              </Text>
            ) : (
              addresses.map((address, index) => (
                <View
                  key={`${address.street}-${index}`}
                  style={[
                    styles.addressCard,
                    index === addresses.length - 1 && { borderBottomWidth: 0 },
                  ]}
                >
                  <View style={styles.addressTop}>
                    <View style={styles.addressTag}>
                      <Text style={styles.addressTagText}>{address.label ?? "Saved"}</Text>
                    </View>
                  </View>
                  <Text style={styles.addressStreet}>{address.street}</Text>
                  <Text style={styles.addressLine}>
                    {address.city}, OR {address.zip}
                  </Text>
                  {address.instructions ? (
                    <Text style={styles.addressNote}>{address.instructions}</Text>
                  ) : null}
                </View>
              ))
            )}

            {adding ? (
              <View style={styles.addForm}>
                <Field
                  label="Label (optional)"
                  value={newAddress.label}
                  onChangeText={(label) => setNewAddress({ ...newAddress, label })}
                  placeholder="Work, Home…"
                />
                <Field
                  label="Street address"
                  value={newAddress.street}
                  onChangeText={(value) => setNewAddress({ ...newAddress, street: value })}
                  placeholder="Street and apartment"
                />
                <View style={styles.cityRow}>
                  <View style={{ flex: 1 }}>
                    <Field
                      label="City"
                      value={newAddress.city}
                      onChangeText={(value) => setNewAddress({ ...newAddress, city: value })}
                      placeholder="Portland"
                    />
                  </View>
                  <View style={{ width: 96 }}>
                    <Field
                      label="ZIP"
                      value={newAddress.zip}
                      onChangeText={(value) => setNewAddress({ ...newAddress, zip: value })}
                      placeholder="97205"
                      keyboardType="number-pad"
                    />
                  </View>
                </View>
                <Field
                  label="Delivery instructions (optional)"
                  value={newAddress.instructions}
                  onChangeText={(value) => setNewAddress({ ...newAddress, instructions: value })}
                  placeholder="Gate code, leave at door…"
                />
                {addressError !== "" && <Text style={styles.error}>{addressError}</Text>}
                <View style={styles.addActions}>
                  <PillButton label="Save address" small onPress={saveAddress} />
                  <Pressable
                    onPress={() => {
                      setAdding(false);
                      setAddressError("");
                    }}
                    hitSlop={8}
                    style={styles.cancelWrap}
                    accessibilityRole="button"
                  >
                    <Text style={styles.link}>Cancel</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <Pressable
                onPress={() => setAdding(true)}
                hitSlop={8}
                style={styles.addLinkWrap}
                accessibilityRole="button"
              >
                <Text style={styles.addLink}>+ Add another address</Text>
              </Pressable>
            )}
          </View>
        </View>

        <Text style={styles.rulesTitle}>How points work</Text>
        <View style={styles.panelShell}>
          <View style={styles.panelCore}>
            {POINT_RULES.map((rule, index) => (
              <View
                key={rule.number}
                style={[styles.ruleRow, index === POINT_RULES.length - 1 && { borderBottomWidth: 0 }]}
              >
                <View style={styles.ruleNumberPill}>
                  <Text style={styles.ruleNumber}>{rule.number}</Text>
                </View>
                <Text style={styles.ruleText}>{rule.text}</Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 132 },
  title: {
    fontFamily: Fonts.sansBold,
    fontSize: 27,
    color: Colors.cocoa,
    letterSpacing: -0.4,
    marginTop: 11,
  },
  subtitle: {
    fontFamily: Fonts.sans,
    fontSize: 12.5,
    lineHeight: 19,
    color: Colors.cocoaSoft,
    marginTop: 6,
  },
  segment: {
    flexDirection: "row",
    backgroundColor: Colors.white,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.line,
    padding: 4,
    gap: 4,
    marginTop: 16,
    ...Shadow,
  },
  segmentItem: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 9,
    borderRadius: Radius.pill,
  },
  segmentItemActive: { backgroundColor: Colors.berry },
  segmentText: { fontFamily: Fonts.sansMedium, fontSize: 12, color: Colors.cocoaSoft },
  segmentTextActive: { fontFamily: Fonts.sansSemi, color: Colors.white },
  panelShell: {
    ...Shell,
    borderRadius: 30,
    backgroundColor: Colors.blushSoft,
    marginTop: 16,
  },
  panelCore: {
    backgroundColor: Colors.white,
    borderRadius: 26,
    padding: 14,
    ...Shadow,
  },
  formSection: {
    fontFamily: Fonts.sansBold,
    fontSize: 13.5,
    color: Colors.cocoa,
    marginTop: 6,
    marginBottom: 10,
    letterSpacing: -0.1,
  },
  field: { marginBottom: 10 },
  fieldLabel: {
    fontFamily: Fonts.sansSemi,
    fontSize: 9.5,
    letterSpacing: 1.1,
    textTransform: "uppercase",
    color: Colors.cocoaSoft,
    marginBottom: 5,
  },
  input: {
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: Fonts.sansMedium,
    fontSize: 13,
    color: Colors.cocoa,
  },
  cityRow: { flexDirection: "row", gap: 10 },
  error: {
    fontFamily: Fonts.sansMedium,
    fontSize: 11.5,
    lineHeight: 17,
    color: Colors.berry,
    marginTop: 2,
    marginBottom: 6,
  },
  demoLinkWrap: { alignSelf: "center", marginTop: 16 },
  demoLink: { fontFamily: Fonts.sansSemi, fontSize: 12, color: Colors.berry },
  hint: {
    textAlign: "center",
    fontFamily: Fonts.sans,
    fontSize: 10.5,
    color: Colors.cocoaSoft,
    marginTop: 8,
  },

  profileRow: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 4 },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: Radius.pill,
    backgroundColor: Colors.berry,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: Colors.white, fontFamily: Fonts.sansBold, fontSize: 15 },
  profileName: {
    fontFamily: Fonts.sansBold,
    fontSize: 19,
    color: Colors.cocoa,
    letterSpacing: -0.2,
  },
  profileEmail: { fontFamily: Fonts.sans, fontSize: 11.5, color: Colors.cocoaSoft, marginTop: 1 },
  signOut: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  link: { fontFamily: Fonts.sansSemi, fontSize: 11, color: Colors.berry },

  loyaltyShell: {
    backgroundColor: Colors.blushSoft,
    borderRadius: 32,
    padding: 4,
    marginTop: 18,
    borderWidth: 1,
    borderColor: "rgba(194, 56, 95, 0.07)",
  },
  loyaltyCore: {
    backgroundColor: Colors.berry,
    borderRadius: 28,
    padding: 18,
  },
  pointsTop: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  pointsValueRow: { flexDirection: "row", alignItems: "baseline", gap: 5, marginTop: 6 },
  pointsValue: {
    fontFamily: Fonts.sansHeavy,
    fontSize: 38,
    lineHeight: 42,
    color: Colors.paper,
    letterSpacing: -0.8,
  },
  pointsUnit: { fontFamily: Fonts.sansMedium, fontSize: 11.5, color: "rgba(255,248,244,0.8)" },
  tierPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(255,248,244,0.18)",
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  tierEmoji: { fontSize: 12 },
  tierName: { fontFamily: Fonts.sansSemi, fontSize: 10, color: Colors.paper },
  track: {
    height: 5,
    borderRadius: Radius.pill,
    backgroundColor: "rgba(255,248,244,0.24)",
    overflow: "hidden",
    marginTop: 14,
  },
  fill: { height: "100%", borderRadius: Radius.pill, backgroundColor: Colors.paper },
  pointsHint: {
    fontFamily: Fonts.sans,
    fontSize: 10.5,
    lineHeight: 16,
    color: "rgba(255,248,244,0.88)",
    marginTop: 10,
  },

  rulesTitle: {
    fontFamily: Fonts.sansBold,
    fontSize: 15,
    color: Colors.cocoa,
    marginTop: 24,
    marginBottom: 0,
    letterSpacing: -0.1,
  },
  emptyAddress: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    lineHeight: 18,
    color: Colors.cocoaSoft,
    paddingVertical: 4,
  },
  addressCard: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.blushSoft,
  },
  addressTop: { flexDirection: "row", marginBottom: 4 },
  addressTag: {
    backgroundColor: Colors.blush,
    borderRadius: Radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  addressTagText: {
    fontFamily: Fonts.sansSemi,
    fontSize: 9,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: Colors.caramelDark,
  },
  addressStreet: { fontFamily: Fonts.sansSemi, fontSize: 12.5, color: Colors.cocoa },
  addressLine: { fontFamily: Fonts.sans, fontSize: 11.5, color: Colors.cocoaSoft, marginTop: 2 },
  addressNote: {
    fontFamily: Fonts.sans,
    fontSize: 10.5,
    color: Colors.cocoaFaint,
    marginTop: 3,
  },
  addLinkWrap: { alignSelf: "flex-start", paddingVertical: 8, marginTop: 2 },
  addLink: { fontFamily: Fonts.sansSemi, fontSize: 12, color: Colors.berry },
  addForm: { marginTop: 8 },
  addActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginTop: 4,
  },
  cancelWrap: { paddingVertical: 6 },
  ruleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: Colors.blushSoft,
  },
  ruleNumberPill: {
    backgroundColor: Colors.blush,
    borderRadius: Radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  ruleNumber: { fontFamily: Fonts.sansSemi, fontSize: 9, letterSpacing: 0.6, color: Colors.caramelDark },
  ruleText: { flex: 1, fontFamily: Fonts.sansMedium, fontSize: 12, lineHeight: 18, color: Colors.cocoaSoft },
});
