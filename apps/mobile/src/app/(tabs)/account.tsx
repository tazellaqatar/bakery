import { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Image } from "expo-image";
import {
  KITCHEN_META,
  LOYALTY_TIERS,
  REWARD_THRESHOLD,
  formatQarCents,
  isShipdayDelivered,
  loyaltyTier,
  normalizeBoxSlots,
  normalizeQatarPhone,
  orderTotalCents,
  puddingByIdFrom,
  type BoardStatus,
  type BoxOrder,
} from "@bakery/shared";
import { Colors, Fonts, InputStyle, Radius, Shadow } from "@/constants/theme";
import { useMenu } from "@/context/menu";
import { useOrders } from "@/context/orders";
import { useSession } from "@/context/session";
import { AppHeader } from "@/components/app-header";
import { Eyebrow } from "@/components/eyebrow";
import { PillButton } from "@/components/cta";
import { Reveal } from "@/components/reveal";
import { Screen } from "@/components/screen";
import { MapPicker } from "@/components/map-picker";
import { productImage } from "@/lib/product-images";

const BADGE: Record<BoardStatus, { bg: string; fg: string }> = {
  new: { bg: Colors.butter, fg: Colors.ink },
  baking: { bg: Colors.pink, fg: Colors.ink },
  ready: { bg: Colors.leafSoft, fg: Colors.leaf },
  handed_over: { bg: Colors.blush, fg: Colors.inkSoft },
  cancelled: { bg: Colors.blush, fg: Colors.inkFaint },
};

function statusLabel(order: BoxOrder): string {
  if (order.status === "handed_over") {
    if (order.fulfillment !== "delivery") return "Picked up";
    return isShipdayDelivered(order.shipdayStatus) ? "Delivered" : "Out for delivery";
  }
  return order.status === "cancelled" ? "Cancelled" : KITCHEN_META[order.status].label;
}

function HistoryCard({ order }: { order: BoxOrder }) {
  const { menu } = useMenu();
  const badge = BADGE[order.status];
  const slots = normalizeBoxSlots(order.slots);
  const counts = Array.from(new Map(slots.map((s) => [s.format + ":" + s.flavor, s])).values()).map((item) => ({
    item,
    pudding: puddingByIdFrom(menu.flavors, item.flavor),
    qty: slots.filter((s) => s.flavor === item.flavor && s.format === item.format).length,
  }));

  return (
    <View style={styles.historyCard}>
      <View style={styles.historyHead}>
        <View style={{ flex: 1 }}>
          <Text style={styles.historyCode}>{order.code}</Text>
          <Text style={styles.historyTitle}>
            {order.size}-box -{" "}
            {formatQarCents(orderTotalCents(order.price, order.deliveryFee ?? 0))}
          </Text>
          <Text style={styles.historyMeta}>
            {order.fulfillment === "pickup" ? "Pick up" : "Delivery"}
            {order.suburb ? ` - ${order.suburb}` : ""} - {order.day}, {order.window} -{" "}
            {order.paymentMethod === "cash" ? "Cash" : "Online"}
          </Text>
          {order.reward ? <Text style={styles.historyReward}>Includes a free extra reward treat</Text> : null}
        </View>
        <View style={[styles.badge, { backgroundColor: badge.bg }]}>
          <Text style={[styles.badgeText, { color: badge.fg }]}>
            {statusLabel(order)}
          </Text>
        </View>
      </View>
      <View style={styles.chips}>
        {counts.map(({ item, pudding, qty }) => (
          <View key={item.format + ":" + item.flavor} style={styles.chip}>
            <Image
              cachePolicy="memory-disk"
              source={productImage(
                item.flavor,
                pudding?.formatDetails?.[item.format]?.image ?? pudding?.image,
                "list"
              )}
              style={styles.chipImage}
            />
            <Text style={styles.chipText}>
              {qty}x {pudding.name}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export default function AccountScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string }>();
  const { ready, customer, requestCode, verifyCode, signOut, addAddress } = useSession();
  const { myOrders } = useOrders();

  const [signinPhone, setSigninPhone] = useState("");
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [pending, setPending] = useState<{
    phone: string;
    mode: "signin" | "signup";
    name?: string;
    email?: string;
  } | null>(null);
  const [otp, setOtp] = useState("");

  const [suName, setSuName] = useState("");
  const [suEmail, setSuEmail] = useState("");
  const [suPhone, setSuPhone] = useState("");
  const [suStreet, setSuStreet] = useState("");
  const [suCity, setSuCity] = useState("Doha");
  const [suZip, setSuZip] = useState("");
  const [suInstructions, setSuInstructions] = useState("");
  const [suPin, setSuPin] = useState<{ lat: number; lng: number } | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [addrEditing, setAddrEditing] = useState(false);

  const paramMode =
    params.mode === "signin" || params.mode === "signup" ? params.mode : null;
  const [modeChoice, setModeChoice] = useState<"signin" | "signup" | null>(null);
  const mode = modeChoice ?? paramMode ?? "signup";
  const setMode = (next: "signin" | "signup") => {
    setModeChoice(next);
    setFormError(null);
  };

  const handleSignUp = async () => {
    setFormError(null);
    if (!suName.trim()) {
      setFormError("Enter your name.");
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(suEmail.trim())) {
      setFormError("Enter a valid email address.");
      return;
    }
    const phone = normalizeQatarPhone(suPhone);
    if (!phone) {
      setFormError("Enter a Qatar mobile number like +974 5555 1234.");
      return;
    }
    setSending(true);
    try {
      const normalized = suEmail.trim().toLowerCase();
      const err = await requestCode(phone, "signup", suName.trim(), normalized);
      if (err) {
        setFormError(err);
        return;
      }
      setPending({ phone, mode: "signup", name: suName.trim(), email: normalized });
      setOtp("");
    } finally {
      setSending(false);
    }
  };

  const handleSignIn = async () => {
    setFormError(null);
    const phone = normalizeQatarPhone(signinPhone);
    if (!phone) {
      setFormError("Enter a Qatar mobile number like +974 5555 1234.");
      return;
    }
    setSending(true);
    try {
      const err = await requestCode(phone, "signin");
      if (err) {
        setFormError(err);
        return;
      }
      setPending({ phone, mode: "signin" });
      setOtp("");
    } finally {
      setSending(false);
    }
  };

  const handleResend = async () => {
    if (!pending) return;
    setFormError(null);
    setSending(true);
    try {
      const err = await requestCode(pending.phone, pending.mode, pending.name, pending.email);
      if (err) setFormError(err);
    } finally {
      setSending(false);
    }
  };

  const handleVerify = async () => {
    if (!pending) return;
    setFormError(null);
    setVerifying(true);
    try {
      const err = await verifyCode({
        phone: pending.phone,
        code: otp,
        mode: pending.mode,
        name: pending.name,
        email: pending.email,
      });
      if (err) {
        setFormError(err);
        return;
      }
      setPending(null);
      setOtp("");
    } finally {
      setVerifying(false);
    }
  };

  const saveAddress = () => {
    if (!suStreet.trim() || !suCity.trim()) {
      setFormError("Add your street and city.");
      return;
    }
    if (!suPin) {
      setFormError("Please pin your delivery location on the map.");
      return;
    }
    addAddress({
      label: "Home",
      street: suStreet.trim(),
      city: suCity.trim(),
      zip: suZip.trim(),
      instructions: suInstructions.trim() || undefined,
      lat: suPin?.lat,
      lng: suPin?.lng,
    });
    setAddrEditing(false);
    setFormError(null);
  };

  if (!ready) {
    return (
      <Screen>
        <View style={styles.headerWrap}><AppHeader /></View>
        <View style={{ flex: 1 }} />
      </Screen>
    );
  }

  if (!customer) {
    return (
      <Screen>
        <View style={styles.headerWrap}><AppHeader /></View>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Reveal>
            <View style={styles.signedOutHero}>
              <Eyebrow style={{ backgroundColor: Colors.cream }}>Profile</Eyebrow>
              <Text style={styles.signedOutTitle}>Your account, your address, your points.</Text>
              <Text style={styles.signedOutBody}>
                Create a profile to order, save your delivery address and map pin, and earn points
                toward free extra treats.
              </Text>
            </View>
          </Reveal>

          <Reveal delay={70}>
            <View style={styles.signInCard}>
              {pending ? (
                <>
                  <Text style={styles.signInTitle}>Check WhatsApp.</Text>
                  <Text style={styles.signInBody}>
                    Your code is on its way to{" "}
                    <Text style={{ fontFamily: Fonts.sansBold }}>{pending.phone}</Text>. It can take
                    a minute - ask the bakery if it doesn&apos;t arrive.
                  </Text>
                  <Text style={styles.fieldLabel}>6-digit code</Text>
                  <TextInput
                    value={otp}
                    onChangeText={(value) => setOtp(value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="123456"
                    placeholderTextColor={Colors.inkFaint}
                    style={styles.input}
                    keyboardType="number-pad"
                    maxLength={6}
                    textContentType="oneTimeCode"
                  />
                  {formError ? <Text style={styles.errorText}>{formError}</Text> : null}
                  <PillButton
                    label={verifying ? "Checking..." : "Verify & continue"}
                    disabled={verifying || otp.length !== 6}
                    onPress={() => void handleVerify()}
                    style={{ marginTop: 14 }}
                  />
                  <View style={styles.codeActions}>
                    <Pressable disabled={sending} onPress={() => void handleResend()}>
                      <Text style={styles.linkText}>{sending ? "Sending..." : "Resend code"}</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        setPending(null);
                        setOtp("");
                        setFormError(null);
                      }}
                    >
                      <Text style={styles.linkText}>Use a different number</Text>
                    </Pressable>
                  </View>
                </>
              ) : (
                <>
                  <View style={styles.modeRow}>
                    <Pressable onPress={() => setMode("signup")} style={[styles.modeChip, mode === "signup" && styles.modeChipActive]}>
                      <Text style={[styles.modeChipText, mode === "signup" && styles.modeChipTextActive]}>Create account</Text>
                    </Pressable>
                    <Pressable onPress={() => setMode("signin")} style={[styles.modeChip, mode === "signin" && styles.modeChipActive]}>
                      <Text style={[styles.modeChipText, mode === "signin" && styles.modeChipTextActive]}>Sign in</Text>
                    </Pressable>
                  </View>

                  {mode === "signup" ? (
                    <>
                      <Text style={styles.signInTitle}>Create your profile.</Text>
                      <Text style={styles.signInBody}>
                        We&apos;ll send a code to your WhatsApp number to confirm it&apos;s you. You
                        can add an address after.
                      </Text>
                      <Text style={styles.fieldLabel}>Name</Text>
                      <TextInput value={suName} onChangeText={setSuName} placeholder="Your name" placeholderTextColor={Colors.inkFaint} style={styles.input} autoCapitalize="words" />
                      <Text style={styles.fieldLabel}>Email</Text>
                      <TextInput value={suEmail} onChangeText={setSuEmail} placeholder="you@example.com" placeholderTextColor={Colors.inkFaint} style={styles.input} autoCapitalize="none" keyboardType="email-address" />
                      <Text style={styles.fieldLabel}>Phone</Text>
                      <TextInput value={suPhone} onChangeText={setSuPhone} placeholder="+974 5555 1234" placeholderTextColor={Colors.inkFaint} style={styles.input} keyboardType="phone-pad" />

                      {formError ? <Text style={styles.errorText}>{formError}</Text> : null}
                      <PillButton
                        label={sending ? "Creating code..." : "Create account"}
                        disabled={sending || !suName.trim() || !suEmail.trim() || !suPhone.trim()}
                        onPress={() => void handleSignUp()}
                        style={{ marginTop: 14 }}
                      />
                    </>
                  ) : (
                    <>
                      <Text style={styles.signInTitle}>Welcome back.</Text>
                      <Text style={styles.signInBody}>We&apos;ll send a code to your WhatsApp number.</Text>
                      <Text style={styles.fieldLabel}>Phone</Text>
                      <TextInput value={signinPhone} onChangeText={setSigninPhone} placeholder="+974 5555 1234" placeholderTextColor={Colors.inkFaint} style={styles.input} keyboardType="phone-pad" />
                      {formError ? <Text style={styles.errorText}>{formError}</Text> : null}
                      <PillButton
                        label={sending ? "Creating code..." : "Sign in"}
                        disabled={sending || !signinPhone.trim()}
                        onPress={() => void handleSignIn()}
                        style={{ marginTop: 14 }}
                      />
                      <Pressable
                        onPress={() => {
                          setFormError(null);
                          setMode("signup");
                        }}
                        style={({ pressed }) => [styles.demoButton, pressed && { opacity: 0.8 }]}
                      >
                        <Text style={styles.demoButtonText}>New here? Create an account</Text>
                      </Pressable>
                    </>
                  )}
                  <Text style={styles.finePrint}>
                    Your profile is linked to your phone and email, so it follows you between
                    devices.
                  </Text>
                </>
              )}
            </View>
          </Reveal>
        </ScrollView>
      </Screen>
    );
  }

  const tier = loyaltyTier(customer.points);
  const firstName = customer.name.split(" ")[0];
  const initials = customer.name.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase();
  const savedAddress = customer.addresses?.[0];

  return (
    <Screen>
      <View style={styles.headerWrap}><AppHeader /></View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Reveal>
          <View style={styles.memberHero}>
            <View style={styles.memberTop}>
              <View style={styles.memberIdentity}>
                <View style={styles.initials}>
                  {customer.avatar ? (
                    <Text style={styles.initialsEmoji}>{customer.avatar}</Text>
                  ) : (
                    <Text style={styles.initialsText}>{initials}</Text>
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.memberName} numberOfLines={1}>{customer.name}</Text>
                  <Text style={styles.memberEmail} numberOfLines={1}>{customer.email}</Text>
                  {customer.phone ? <Text style={styles.memberEmail} numberOfLines={1}>{customer.phone}</Text> : null}
                </View>
              </View>
              <Pressable onPress={signOut} style={({ pressed }) => [styles.signOut, pressed && { opacity: 0.75 }]} accessibilityRole="button">
                <Text style={styles.signOutText}>Sign out</Text>
              </Pressable>
            </View>
            <Eyebrow style={{ backgroundColor: Colors.cream, marginTop: 18 }}>Profile</Eyebrow>
            <Text style={styles.memberTitle}>{customer.points} points, {firstName}.</Text>
            <Text style={styles.memberTierLine}>
              {tier.next ? `${tier.next.minPoints - customer.points} points to ${tier.next.name} - ${tier.next.perk.toLowerCase()}.` : "Top tier reached."} {tier.current.perk}.
            </Text>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${Math.max(4, Math.round(tier.progress * 100))}%` }]} />
            </View>
            <View style={styles.progressLabels}>
              <Text style={styles.progressLabel}>{tier.current.name}</Text>
              <Text style={styles.progressLabel}>{tier.next ? `${tier.next.minPoints} pts - ${tier.next.name}` : "Top tier"}</Text>
            </View>
            <View style={styles.memberButtons}>
              <PillButton label="Build a box" small onPress={() => router.push("/shop")} />
            </View>
            <Text style={styles.redeemedNote}>
              {customer.points >= REWARD_THRESHOLD
                ? "You have a free extra treat waiting - use your 100 points at checkout for any flavour, any format."
                : `Redeem ${REWARD_THRESHOLD} pts at checkout for a free extra treat (any flavour, any format).`}
            </Text>
          </View>
        </Reveal>

        <Reveal delay={50}>
          <Pressable
            onPress={() => router.push("/daily-game")}
            style={({ pressed }) => [styles.gameCard, pressed && { opacity: 0.88 }]}
            accessibilityRole="button"
            accessibilityLabel="Open your daily game"
          >
            <Text style={styles.gameCardEmoji} aria-hidden={true}>🎁</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.gameCardTitle}>Daily free-treat game</Text>
              <Text style={styles.gameCardSub}>
                Tap once a day to reveal a free cookie, pudding or cinnamon roll for your next box.
              </Text>
            </View>
            <Text style={styles.gameCardArrow} aria-hidden={true}>&gt;</Text>
          </Pressable>
        </Reveal>

        <Reveal delay={70}>
          <View style={styles.addressCard}>
            <View style={styles.addressHead}>
              <View style={{ flex: 1 }}>
                <Text style={styles.blockMicroInner}>My addresses</Text>
                <Text style={styles.addressTitle}>Saved delivery address</Text>
                <Text style={styles.addressSub}>This address and pin are used at checkout.</Text>
              </View>
              <Pressable onPress={() => { setAddrEditing((v) => !v); setFormError(null); if (!addrEditing && savedAddress) { setSuStreet(savedAddress.street); setSuCity(savedAddress.city); setSuZip(savedAddress.zip || ""); setSuInstructions(savedAddress.instructions || ""); setSuPin(savedAddress.lat && savedAddress.lng ? { lat: savedAddress.lat, lng: savedAddress.lng } : null); } }} style={styles.pinBtn}>
                <Text style={styles.pinBtnText}>{addrEditing ? "Cancel" : savedAddress ? "Edit" : "Add"}</Text>
              </Pressable>
            </View>

            {savedAddress && !addrEditing ? (
              <View style={{ marginTop: 12 }}>
                <View style={styles.savedAddressBlock}>
                  <Text style={styles.addressLine}>{savedAddress.street}</Text>
                  <Text style={styles.addressLine}>{savedAddress.city}{savedAddress.zip ? `, ${savedAddress.zip}` : ""}</Text>
                  {savedAddress.instructions ? <Text style={styles.addressNote}>Note: {savedAddress.instructions}</Text> : null}
                  <Text style={styles.pinStatus}>
                    {savedAddress.lat && savedAddress.lng ? `Map pin saved: ${savedAddress.lat.toFixed(5)}, ${savedAddress.lng.toFixed(5)}` : "No map pin yet - add one for precise delivery."}
                  </Text>
                </View>
              </View>
            ) : null}

            {!savedAddress && !addrEditing ? (
              <View style={styles.historyEmpty}>
                <Text style={styles.historyEmptyText}>No saved address yet.</Text>
                <PillButton label="Add address" small onPress={() => setAddrEditing(true)} style={{ marginTop: 10 }} />
              </View>
            ) : null}

            {addrEditing ? (
              <View style={{ marginTop: 10 }}>
                <Text style={styles.fieldLabel}>Street / building</Text>
                <TextInput value={suStreet} onChangeText={setSuStreet} placeholder="Street, building, apartment" placeholderTextColor={Colors.inkFaint} style={styles.input} />
                <View style={styles.row2}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLabel}>City</Text>
                    <TextInput value={suCity} onChangeText={setSuCity} placeholder="Doha" placeholderTextColor={Colors.inkFaint} style={styles.input} />
                  </View>
                  <View style={{ width: 110 }}>
                    <Text style={styles.fieldLabel}>Zone / ZIP</Text>
                    <TextInput value={suZip} onChangeText={setSuZip} placeholder="Zone" placeholderTextColor={Colors.inkFaint} style={styles.input} />
                  </View>
                </View>
                <Text style={styles.fieldLabel}>Delivery note (optional)</Text>
                <TextInput value={suInstructions} onChangeText={setSuInstructions} placeholder="Gate code, leave at door..." placeholderTextColor={Colors.inkFaint} style={styles.input} />
                <View style={styles.pinCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pinTitle}>Map pin</Text>
                    <Text style={styles.pinBody}>{suPin ? `Pinned: ${suPin.lat.toFixed(5)}, ${suPin.lng.toFixed(5)}` : "Pin your exact location on the map."}</Text>
                  </View>
                  <Pressable onPress={() => setMapOpen(true)} style={styles.pinBtn}><Text style={styles.pinBtnText}>{suPin ? "Change pin" : "Pin on map"}</Text></Pressable>
                </View>
                {formError ? <Text style={styles.errorText}>{formError}</Text> : null}
                <PillButton label="Save address" onPress={saveAddress} style={{ marginTop: 12 }} />
              </View>
            ) : null}
          </View>
        </Reveal>

        <Reveal delay={110}>
          <Text style={styles.blockMicro}>Orders</Text>
          <Text style={styles.historyHeading}>Your box history.</Text>
          <Text style={styles.historySub}>Boxes you order while signed in show up here with their live status.</Text>
          {myOrders.length === 0 ? (
            <View style={styles.historyEmpty}>
              <Text style={styles.historyEmptyText}>No boxes yet.</Text>
              <PillButton label="Build your first box" small onPress={() => router.push("/shop")} style={{ marginTop: 12 }} />
            </View>
          ) : (
            <View style={{ gap: 10, marginTop: 14 }}>
              {myOrders.map((order) => (<HistoryCard key={order.id} order={order} />))}
            </View>
          )}
        </Reveal>

        <Reveal delay={150}>
          <View style={styles.rewards}>
            <Eyebrow tone="light">Rewards</Eyebrow>
            <Text style={styles.rewardsTitle}>How points work.</Text>
            <Text style={styles.rewardsSub}>You earn 1 point per 1 QAR when signed in.</Text>
            <View style={{ gap: 8, marginTop: 14 }}>
              {LOYALTY_TIERS.map((entry) => {
                const reached = customer.points >= entry.minPoints;
                const current = tier.current.name === entry.name;
                return (
                  <View key={entry.name} style={[styles.tierRow, current && styles.tierRowCurrent]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.tierName, current && { color: Colors.ink }]}>{entry.name}</Text>
                      <Text style={[styles.tierPerk, current && { color: "rgba(61,35,29,0.68)" }]}>{entry.perk}</Text>
                    </View>
                    <View style={[styles.tierPill, current ? { backgroundColor: Colors.ink } : reached ? { backgroundColor: "rgba(238,183,214,0.22)" } : { backgroundColor: "rgba(253,248,245,0.08)" }]}>
                      <Text style={[styles.tierPillText, current ? { color: Colors.cream } : reached ? { color: Colors.pink } : { color: "rgba(253,248,245,0.55)" }]}>{entry.minPoints} pts</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        </Reveal>

        <MapPicker visible={mapOpen} initial={suPin ?? (savedAddress?.lat && savedAddress?.lng ? { lat: savedAddress.lat, lng: savedAddress.lng } : null)} onClose={() => setMapOpen(false)} onConfirm={(c) => { setSuPin(c); setMapOpen(false); }} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerWrap: { backgroundColor: Colors.paper },
  content: { paddingHorizontal: 16, paddingTop: 2, paddingBottom: 132 },
  signedOutHero: { backgroundColor: Colors.pink, borderRadius: 34, padding: 20, overflow: "hidden" },
  signedOutTitle: { fontFamily: Fonts.display, fontSize: 30, lineHeight: 32, letterSpacing: -1.1, color: Colors.ink, marginTop: 12 },
  signedOutBody: { fontFamily: Fonts.sans, fontSize: 13.5, lineHeight: 20.5, color: "rgba(61,35,29,0.78)", marginTop: 10 },
  signInCard: { marginTop: 14, backgroundColor: Colors.white, borderRadius: 30, padding: 18, borderWidth: 1, borderColor: Colors.line, ...Shadow },
  modeRow: { flexDirection: "row", gap: 8, marginBottom: 6 },
  modeChip: { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: Radius.pill, backgroundColor: Colors.blush },
  modeChipActive: { backgroundColor: Colors.ink },
  modeChipText: { fontFamily: Fonts.sansSemi, fontSize: 12.5, color: Colors.inkSoft },
  modeChipTextActive: { color: Colors.cream, fontFamily: Fonts.sansBold },
  signInTitle: { fontFamily: Fonts.display, fontSize: 25, letterSpacing: -0.8, color: Colors.ink, marginTop: 10 },
  signInBody: { fontFamily: Fonts.sans, fontSize: 12.5, lineHeight: 18.5, color: Colors.inkSoft, marginTop: 5 },
  fieldLabel: { fontFamily: Fonts.sansBold, fontSize: 10, letterSpacing: 1.5, textTransform: "uppercase", color: Colors.inkSoft, marginTop: 13, marginBottom: 6 },
  optional: { fontFamily: Fonts.sansMedium, letterSpacing: 0, textTransform: "none", color: Colors.inkFaint },
  input: { ...InputStyle },
  row2: { flexDirection: "row", gap: 10 },
  blockMicroInner: { fontFamily: Fonts.sansBold, fontSize: 10, letterSpacing: 1.8, textTransform: "uppercase", color: Colors.raspberryInk, marginTop: 20 },
  pinCard: { marginTop: 14, flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: Colors.blush, borderRadius: 20, padding: 14 },
  pinTitle: { fontFamily: Fonts.sansBold, fontSize: 12.5, color: Colors.ink },
  pinBody: { fontFamily: Fonts.sans, fontSize: 11.5, lineHeight: 16.5, color: Colors.inkSoft, marginTop: 3 },
  pinBtn: { backgroundColor: Colors.ink, borderRadius: Radius.pill, paddingHorizontal: 14, paddingVertical: 10 },
  pinBtnText: { fontFamily: Fonts.sansSemi, fontSize: 12, color: Colors.pink },
  errorText: { fontFamily: Fonts.sansSemi, fontSize: 12, color: Colors.danger, marginTop: 10 },
  demoButton: { marginTop: 10, height: 44, borderRadius: Radius.pill, borderWidth: 1.5, borderColor: Colors.ink, alignItems: "center", justifyContent: "center" },
  demoButtonText: { fontFamily: Fonts.sansSemi, fontSize: 13, color: Colors.ink },
  codeActions: { flexDirection: "row", justifyContent: "space-between", marginTop: 14 },
  linkText: { fontFamily: Fonts.sansSemi, fontSize: 12.5, color: Colors.ink, textDecorationLine: "underline" },
  demoNote: { fontFamily: Fonts.sansSemi, fontSize: 11, color: Colors.inkSoft, textAlign: "center", marginTop: 8 },
  finePrint: { fontFamily: Fonts.sans, fontSize: 10.5, lineHeight: 15, color: Colors.inkFaint, textAlign: "center", marginTop: 10 },
  memberHero: { backgroundColor: Colors.pink, borderRadius: 34, padding: 18, overflow: "hidden" },
  memberTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  memberIdentity: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1, minWidth: 0 },
  initials: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.ink, alignItems: "center", justifyContent: "center" },
  initialsText: { fontFamily: Fonts.sansBold, fontSize: 13, color: Colors.cream },
  initialsEmoji: { fontSize: 18, lineHeight: 22 },
  memberName: { fontFamily: Fonts.sansBold, fontSize: 14, color: Colors.ink },
  memberEmail: { fontFamily: Fonts.sans, fontSize: 11.5, color: "rgba(61,35,29,0.62)" },
  signOut: { backgroundColor: Colors.cream, borderRadius: Radius.pill, paddingHorizontal: 12, paddingVertical: 7 },
  signOutText: { fontFamily: Fonts.sansSemi, fontSize: 11, color: Colors.ink },
  memberTitle: { fontFamily: Fonts.display, fontSize: 31, lineHeight: 33, letterSpacing: -1.1, color: Colors.ink, marginTop: 10 },
  memberTierLine: { fontFamily: Fonts.sans, fontSize: 13, lineHeight: 19, color: "rgba(61,35,29,0.78)", marginTop: 8 },
  progressTrack: { height: 10, borderRadius: 999, backgroundColor: "rgba(253,248,245,0.65)", overflow: "hidden", marginTop: 14 },
  progressFill: { height: "100%", borderRadius: 999, backgroundColor: Colors.ink },
  progressLabels: { flexDirection: "row", justifyContent: "space-between", marginTop: 6 },
  progressLabel: { fontFamily: Fonts.sansSemi, fontSize: 10.5, color: "rgba(61,35,29,0.68)" },
  memberButtons: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 14 },
  redeemedNote: { fontFamily: Fonts.sansSemi, fontSize: 12, lineHeight: 17, color: Colors.ink, backgroundColor: "rgba(253,248,245,0.62)", borderRadius: 16, paddingHorizontal: 12, paddingVertical: 9, marginTop: 12, overflow: "hidden" },
  addressCard: { marginTop: 14, backgroundColor: Colors.white, borderRadius: 28, borderWidth: 1, borderColor: Colors.line, padding: 16, ...Shadow },
  gameCard: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 14, backgroundColor: Colors.butter, borderRadius: 26, borderWidth: 1, borderColor: "rgba(74,18,48,0.08)", paddingVertical: 14, paddingHorizontal: 16, ...Shadow },
  gameCardEmoji: { fontSize: 26 },
  gameCardTitle: { fontFamily: Fonts.sansBold, fontSize: 13.5, color: Colors.ink },
  gameCardSub: { fontFamily: Fonts.sans, fontSize: 11.5, lineHeight: 16, color: Colors.inkSoft, marginTop: 2 },
  gameCardArrow: { fontFamily: Fonts.display, fontSize: 22, color: Colors.ink },
  addressHead: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 10 },
  addressTitle: { fontFamily: Fonts.display, fontSize: 22, letterSpacing: -0.6, color: Colors.ink, marginTop: 4 },
  addressSub: { fontFamily: Fonts.sans, fontSize: 12, lineHeight: 17, color: Colors.inkSoft, marginTop: 4 },
  savedAddressBlock: { backgroundColor: Colors.blush, borderRadius: 18, padding: 14 },
  addressLine: { fontFamily: Fonts.sans, fontSize: 13, lineHeight: 19, color: Colors.ink },
  addressNote: { fontFamily: Fonts.sans, fontSize: 12, lineHeight: 17, color: Colors.inkSoft, marginTop: 6 },
  pinStatus: { fontFamily: Fonts.sansSemi, fontSize: 11.5, lineHeight: 16, color: Colors.raspberryInk, marginTop: 8 },
  blockMicro: { fontFamily: Fonts.sansBold, fontSize: 10, letterSpacing: 1.8, textTransform: "uppercase", color: Colors.raspberryInk, marginTop: 24 },
  historyHeading: { fontFamily: Fonts.display, fontSize: 22, letterSpacing: -0.7, color: Colors.ink, marginTop: 6 },
  historySub: { fontFamily: Fonts.sans, fontSize: 12.5, lineHeight: 18.5, color: Colors.inkSoft, marginTop: 5 },
  historyEmpty: { marginTop: 12, borderRadius: 24, borderWidth: 2, borderStyle: "dashed", borderColor: Colors.line, alignItems: "center", paddingVertical: 22, paddingHorizontal: 16 },
  historyEmptyText: { fontFamily: Fonts.sansMedium, fontSize: 12.5, color: Colors.inkSoft },
  historyCard: { backgroundColor: Colors.white, borderRadius: 24, borderWidth: 1, borderColor: Colors.line, padding: 14, ...Shadow },
  historyHead: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8 },
  historyCode: { fontFamily: Fonts.sansBold, fontSize: 10, letterSpacing: 1.4, color: Colors.raspberryInk },
  historyTitle: { fontFamily: Fonts.display, fontSize: 18, letterSpacing: -0.4, color: Colors.ink, marginTop: 2 },
  historyMeta: { fontFamily: Fonts.sans, fontSize: 11, color: Colors.inkSoft, marginTop: 2 },
  historyReward: { alignSelf: "flex-start", fontFamily: Fonts.sansBold, fontSize: 10.5, color: Colors.ink, backgroundColor: Colors.pink, borderRadius: Radius.pill, paddingHorizontal: 10, paddingVertical: 4, marginTop: 7, overflow: "hidden" },
  badge: { borderRadius: Radius.pill, paddingHorizontal: 10, paddingVertical: 4.5 },
  badgeText: { fontFamily: Fonts.sansBold, fontSize: 10.5 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  chip: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: Colors.blush, borderRadius: Radius.pill, paddingVertical: 3, paddingLeft: 3, paddingRight: 9 },
  chipImage: { width: 20, height: 20, borderRadius: 10, backgroundColor: Colors.cream },
  chipText: { fontFamily: Fonts.sansSemi, fontSize: 10, color: Colors.ink },
  rewards: { marginTop: 20, backgroundColor: Colors.brown, borderRadius: 30, padding: 18 },
  rewardsTitle: { fontFamily: Fonts.display, fontSize: 23, letterSpacing: -0.7, color: Colors.cream, marginTop: 9 },
  rewardsSub: { fontFamily: Fonts.sans, fontSize: 12.5, lineHeight: 18.5, color: "rgba(253,248,245,0.66)", marginTop: 5 },
  tierRow: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 18, backgroundColor: "rgba(253,248,245,0.06)", paddingHorizontal: 13, paddingVertical: 11 },
  tierRowCurrent: { backgroundColor: Colors.pink },
  tierName: { fontFamily: Fonts.sansBold, fontSize: 12.5, color: Colors.cream },
  tierPerk: { fontFamily: Fonts.sans, fontSize: 11, lineHeight: 15.5, color: "rgba(253,248,245,0.58)", marginTop: 1 },
  tierPill: { borderRadius: Radius.pill, paddingHorizontal: 9, paddingVertical: 5 },
  tierPillText: { fontFamily: Fonts.sansBold, fontSize: 10 },
});
