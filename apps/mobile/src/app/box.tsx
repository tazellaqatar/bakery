import { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {

  formatBoxPrice,

  REWARD_THRESHOLD,
  ORDER_TIME_SLOTS,
  availableFlavors,
  availableTimeSlots,
  boxPriceFrom,
  daysBetweenKeys,
  formatLabelFrom,
  formatQarCents,
  gamePrizeLabel,
  normalizeDeliveryFeeCents,
  orderTotalCents,
  orderableDayKeys,
  qatarOffsetLabel,
  qatarDayLabel,
  qatarTodayKey,
  makeOrderCode,
  normalizeBoxSlots,
  pointsFor,
  puddingByIdFrom,

  type BoxItem,
  type BoxOrder,
  type DailyGamePrize,
  type FulfillmentType,
  type FlavorId,
  type PaymentMethod,
  type ProductFormat,
} from "@bakery/shared";
import { Colors, Fonts, InputStyle, Radius, Shadow } from "@/constants/theme";
import { useBox } from "@/context/box";
import { useMenu } from "@/context/menu";
import { useOrders } from "@/context/orders";
import { useSession } from "@/context/session";
import { PillButton } from "@/components/cta";
import { Eyebrow } from "@/components/eyebrow";
import { BackIcon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { Screen } from "@/components/screen";
import { MapPicker } from "@/components/map-picker";
import { productImage } from "@/lib/product-images";
import { WEB_API_BASE } from "@/lib/config";
import { createOrder } from "@/lib/sync";
import { getDailyGame } from "@/lib/daily-game";

/** Generated in an event handler, outside render. */
function makeBoxId(): string {
  return `box-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
}

function CheckoutHeader({ onBack }: { onBack: () => void }) {
  return (
    <View style={styles.headerRow}>
      <Pressable
        onPress={onBack}
        style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.7 }]}
        accessibilityRole="button"
        accessibilityLabel="Go back"
      >
        <BackIcon color={Colors.ink} size={18} />
      </Pressable>
      <View style={styles.headerBrand}>
        <Logo scale={0.8} />
      </View>
      <View style={styles.headerSpacer} />
    </View>
  );
}

export default function BoxCheckoutScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    ready,
    size,
    slots,
    count,
    price,
    full,
    setSize,
    removeAt,
    clear,
    showToast,
  } = useBox();
  const { menu } = useMenu();
  const { placeOrder } = useOrders();
  const { ready: sessionReady, customer, token, refreshCustomer } = useSession();

  const [dayReference] = useState(() => new Date());
  const dayOptions = orderableDayKeys(menu.activeOrderDays, menu.lastOrderTime, dayReference).map(
    (key) => ({
      key,
      label: qatarOffsetLabel(
        daysBetweenKeys(qatarTodayKey(dayReference), key),
        dayReference
      ),
    })
  );

  const [fulfillment, setFulfillment] = useState<FulfillmentType>("pickup");
  const [dayKey, setDayKey] = useState(() => dayOptions[0]?.key ?? qatarTodayKey(dayReference));
  const selectedDayKey = dayOptions.some((option) => option.key === dayKey)
    ? dayKey
    : dayOptions[0]?.key ?? qatarTodayKey(dayReference);
  const [selectedWindow, setSelectedWindow] = useState<string>(ORDER_TIME_SLOTS[1]);
  const availableSlots = availableTimeSlots(selectedDayKey, dayReference, ORDER_TIME_SLOTS);
  const timeWindow = availableSlots.includes(selectedWindow)
    ? selectedWindow
    : availableSlots[0] ?? "";
  const deliveryFee =
    fulfillment === "delivery" ? normalizeDeliveryFeeCents(menu.deliveryFeeCents) : 0;
  const total = orderTotalCents(price, deliveryFee);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("online");
  const savedAddress = customer?.addresses?.[0];
  const [suburb, setSuburb] = useState(savedAddress?.city || "");
  const [street, setStreet] = useState(savedAddress?.street || "");
  const [name, setName] = useState(customer?.name ?? "");
  const [contact, setContact] = useState(customer?.phone ?? "");
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(
    savedAddress?.lat && savedAddress?.lng ? { lat: savedAddress.lat, lng: savedAddress.lng } : null
  );
  // The screen can mount before sign-in, so fall back to the profile values.
  const orderName = name.trim() || customer?.name || "";
  const orderContact = contact.trim() || customer?.phone || "";
  const orderStreet = street.trim() || savedAddress?.street || "";
  const orderCity = suburb.trim() || savedAddress?.city || "";
  const orderPin =
    pin ??
    (savedAddress?.lat !== undefined && savedAddress?.lng !== undefined
      ? { lat: savedAddress.lat, lng: savedAddress.lng }
      : null);
  const [mapOpen, setMapOpen] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<BoxOrder | null>(null);
  const [createdOrder, setCreatedOrder] = useState<BoxOrder | null>(null);
  const [earned, setEarned] = useState(0);
  const [paying, setPaying] = useState(false);
  const [useReward, setUseReward] = useState(false);
  const [rewardFlavor, setRewardFlavor] = useState<FlavorId | null>(null);
  const [rewardFormat, setRewardFormat] = useState<ProductFormat>("pudding");
  const [gameGift, setGameGift] = useState<DailyGamePrize | null>(null);

  // An unclaimed daily-game prize is added automatically as a free extra slot.
  useEffect(() => {
    if (!sessionReady || !token || !customer?.id) return;
    let active = true;
    void getDailyGame(token).then((result) => {
      if (active && result.ok) setGameGift(result.state?.gift ?? null);
    });
    return () => {
      active = false;
    };
  }, [sessionReady, token, customer?.id]);

  const firstName = customer?.name.split(" ")[0];
  const rewardFlavors = availableFlavors(menu.flavors);
  const canRedeemReward = (customer?.points ?? 0) >= REWARD_THRESHOLD;

  if (!ready || !sessionReady) {
    return (
      <Screen edges={["top", "bottom"]}>
        <View style={styles.blank} />
      </Screen>
    );
  }

  if (sent) {
    const sentSlots = normalizeBoxSlots(sent.slots);
    const counts = Array.from(new Map(sentSlots.map((s) => [s.format + ':' + s.flavor, s])).values()).map((item) => ({
      item,
      pudding: puddingByIdFrom(menu.flavors, item.flavor),
      qty: sentSlots.filter((s) => s.flavor === item.flavor && s.format === item.format).length,
    }));

    return (
      <Screen edges={["top", "bottom"]}>
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]}>
          <CheckoutHeader onBack={() => router.replace("/shop")} />
          <View style={styles.sentCard}>
            <View style={styles.sentTick}>
              <Text style={styles.sentTickText}>OK</Text>
            </View>
            <Eyebrow tone="light" style={{ backgroundColor: "rgba(253,248,245,0.14)" }}>
              Sent to the kitchen
            </Eyebrow>
            <Text style={styles.sentTitle}>Your box is in.</Text>
            <Text style={styles.sentBody}>
              {sent.paymentMethod === "cash"
                ? `Pay ${formatQarCents(orderTotalCents(sent.price, sent.deliveryFee ?? 0))} in cash when you ${
                    sent.fulfillment === "delivery" ? "receive your delivery" : "pick up your box"
                  }. Keep this code handy.`
                : "Complete payment in MyFatoorah to confirm your box. Keep this code handy."}
            </Text>
            <View style={styles.codeBox}>
              <Text style={styles.codeLabel}>Your order code</Text>
              <Text style={styles.codeValue}>{sent.code}</Text>
            </View>
            <View style={styles.sentRows}>
              <View style={styles.sentRow}>
                <Text style={styles.sentRowLabel}>Box</Text>
                <Text style={styles.sentRowValue}>
                  {sent.size}-box - {formatBoxPrice(sent.price)}
                </Text>
              </View>
              {sent.fulfillment === "delivery" ? (
                <View style={styles.sentRow}>
                  <Text style={styles.sentRowLabel}>Delivery</Text>
                  <Text style={styles.sentRowValue}>
                    {sent.deliveryFee ? formatQarCents(sent.deliveryFee) : "Free"}
                  </Text>
                </View>
              ) : null}
              <View style={styles.sentRow}>
                <Text style={styles.sentRowLabel}>
                  {sent.paymentMethod === "cash" ? "Cash due" : "Total"}
                </Text>
                <Text style={styles.sentRowValue}>
                  {formatQarCents(orderTotalCents(sent.price, sent.deliveryFee ?? 0))}
                </Text>
              </View>
              <View style={styles.sentRow}>
                <Text style={styles.sentRowLabel}>Payment</Text>
                <Text style={styles.sentRowValue}>
                  {sent.paymentMethod === "cash" ? "Cash on handover" : "Online via MyFatoorah"}
                </Text>
              </View>
              {sent.reward ? (
                <View style={styles.sentRow}>
                  <Text style={styles.sentRowLabel}>Reward</Text>
                  <Text style={styles.sentRowValue}>100 pts - free extra treat</Text>
                </View>
              ) : null}
              <View style={styles.sentRow}>
                <Text style={styles.sentRowLabel}>When</Text>
                <Text style={styles.sentRowValue}>
                  {sent.day}, {sent.window}
                </Text>
              </View>
              <View style={styles.sentRow}>
                <Text style={styles.sentRowLabel}>How</Text>
                <Text style={styles.sentRowValue}>
                  {sent.fulfillment === "pickup" ? "Pick up - Doha" : `Delivery - ${sent.suburb}`}
                </Text>
              </View>
            </View>
            <View style={styles.sentPuddings}>
              {counts.map(({ item, pudding, qty }) =>
                pudding ? (
                  <View key={`${item.format}:${item.flavor}`} style={styles.sentPudding}>
                    <Image
                      cachePolicy="memory-disk"
                      source={productImage(
                        pudding.id,
                        pudding.formatDetails?.[item.format]?.image ?? pudding.image,
                        "list"
                      )}
                      style={styles.sentPuddingImage}
                    />
                    <Text style={styles.sentPuddingText}>
                      {qty}x {pudding.name}
                    </Text>
                  </View>
                ) : null
              )}
            </View>
            {sent.reward ? (
              <Text style={styles.rewardNote}>
                100 Cult Card points redeemed - your free extra treat is in the box.
              </Text>
            ) : null}
            {earned > 0 && firstName ? (
              <Text style={styles.pointsNote}>
                +{earned} Cult Card points added for {firstName}.
              </Text>
            ) : null}
          </View>

          <View style={{ gap: 10, marginTop: 16 }}>
            <PillButton label="See my boxes" onPress={() => router.replace("/orders")} />
            <PillButton
              label="Back to the shop"
              variant="outline"
              onPress={() => router.replace("/shop")}
            />
          </View>
        </ScrollView>
      </Screen>
    );
  }

  if (count === 0) {
    return (
      <Screen edges={["top", "bottom"]}>
        <CheckoutHeader onBack={() => router.back()} />
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyTitle}>Your box is empty.</Text>
          <Text style={styles.emptyBody}>
            Pick a size and fill it with any of our puddings. We&apos;ll take it from there.
          </Text>
          <PillButton
            label="Build your box"
            onPress={() => router.replace("/shop")}
            style={{ marginTop: 18 }}
          />
        </View>
      </Screen>
    );
  }

  if (!customer) {
    return (
      <Screen edges={["top", "bottom"]}>
        <CheckoutHeader onBack={() => router.back()} />
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyTitle}>Create an account to order.</Text>
          <Text style={styles.emptyBody}>
            It takes a few seconds - we save your address and points so your next box is faster.
          </Text>
          <PillButton
            label="Create an account"
            onPress={() => router.push("/account?mode=signup")}
            style={{ marginTop: 18 }}
          />
          <Pressable
            onPress={() => router.push("/account?mode=signin")}
            style={({ pressed }) => [styles.gateLink, pressed && { opacity: 0.7 }]}
            accessibilityRole="button"
          >
            <Text style={styles.gateLinkText}>I already have an account</Text>
          </Pressable>
        </View>
      </Screen>
    );
  }

  const handleSend = async () => {
    if (!customer) {
      setError("Create an account first so we can send your box to the kitchen.");
      return;
    }
    if (!menu.takingOrders) {
      setError("We're not taking new orders right now. Please check back soon.");
      return;
    }
    if (!dayOptions.length || !timeWindow) {
      setError("No more order times today. Please check back tomorrow or pick another day.");
      return;
    }
    if (!full) {
      setError("Fill every slot before sending your box to the kitchen.");
      return;
    }
    if (!orderName) {
      setError("Tell us who the box is for.");
      return;
    }
    if (!orderContact) {
      setError("Add a phone number or Instagram handle so we can confirm.");
      return;
    }
    if (fulfillment === "delivery" && (!orderStreet || !orderCity)) {
      setError("Add your delivery address so we know where to go.");
      return;
    }
    if (fulfillment === "delivery" && !orderPin) {
      setError("Please pin your delivery location on the map.");
      return;
    }
    if (useReward && gameGift) {
      setError("Your daily game gift is already your free treat for this box.");
      return;
    }
    if (useReward && !canRedeemReward) {
      setError(`You need ${REWARD_THRESHOLD} Cult Card points to redeem a free extra treat.`);
      return;
    }
    if (useReward && !rewardFlavor) {
      setError("Pick a flavour for your free reward treat.");
      return;
    }

    const filled = slots.filter((slot): slot is BoxItem => slot !== null);
    const fulfillmentDate = selectedDayKey;
    const reuse = createdOrder?.paymentMethod === paymentMethod ? createdOrder : null;
    const giftSlot: BoxItem | null =
      gameGift && !reuse
        ? { flavor: gameGift.prizeFlavor as FlavorId, format: gameGift.prizeFormat }
        : null;
    const rewardItem: BoxItem | null =
      useReward && rewardFlavor ? { flavor: rewardFlavor, format: rewardFormat } : null;
    const boxPrice = boxPriceFrom(menu.boxes, size);
    const order: BoxOrder = {
      id: reuse?.id ?? makeBoxId(),
      code: reuse?.code ?? makeOrderCode(),
      createdAt: reuse?.createdAt ?? new Date().toISOString(),
      name: orderName,
      contact: orderContact,
      note: note.trim() || undefined,
      fulfillment,
      suburb: fulfillment === "delivery" ? `${orderStreet}, ${orderCity}` : undefined,
      deliveryLat: fulfillment === "delivery" ? orderPin?.lat : undefined,
      deliveryLng: fulfillment === "delivery" ? orderPin?.lng : undefined,
      day: qatarDayLabel(fulfillmentDate, dayReference),
      fulfillmentDate,
      window: timeWindow,
      size,
      price: boxPrice,
      deliveryFee,
      slots: giftSlot ? [...filled, giftSlot] : rewardItem ? [...filled, rewardItem] : filled,
      reward: rewardItem ? true : undefined,
      gamePlayId: giftSlot && gameGift ? gameGift.id : undefined,
      status: "new",
      origin: "customer",
      customerEmail: customer.email,
      paymentMethod,
      paymentStatus: paymentMethod === "cash" ? "unpaid" : "pending",
    };

    setError(null);
    setPaying(true);
    try {
      // The server validates the box, prices it and links the signed-in
      // account. Wait for its answer before clearing the box or showing success.
      let serverOrder = reuse;
      if (!serverOrder) {
        const created = await createOrder(order, token, 10_000);
        if (!created.ok || !created.order) {
          setError(created.error || "Could not place your order. Please try again.");
          return;
        }
        serverOrder = { ...created.order, customerEmail: customer.email };
        setCreatedOrder(serverOrder);
      }

      if (paymentMethod === "cash") {
        const points = pointsFor(serverOrder.price);
        const pointDelta = Math.max(0, points - (rewardItem ? REWARD_THRESHOLD : 0));
        placeOrder(serverOrder);
        clear();
        setCreatedOrder(null);
        setGameGift(null);
        setEarned(pointDelta);
        setSent(serverOrder);
        void refreshCustomer();
        return;
      }

      const res = await fetch(`${WEB_API_BASE}/api/myfatoorah/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: serverOrder.id,
          customerEmail: customer.email || undefined,
        }),
      });
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; error?: string; paymentUrl?: string; invoiceId?: string }
        | null;
      if (!res.ok || !data?.ok || !data.paymentUrl) {
        throw new Error(data?.error || "Could not start payment. Please try again.");
      }

      const pendingOrder: BoxOrder = {
        ...serverOrder,
        paymentStatus: "pending",
        paymentId: data.invoiceId,
        paymentUrl: data.paymentUrl,
      };
      placeOrder(pendingOrder);
      clear();
      setCreatedOrder(null);
      setGameGift(null);
      setEarned(0);
      setSent(pendingOrder);
      void refreshCustomer();
      await Linking.openURL(data.paymentUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start payment. Please try again.");
    } finally {
      setPaying(false);
    }
  };

  return (
    <Screen edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <CheckoutHeader onBack={() => router.back()} />
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Eyebrow>Checkout</Eyebrow>
          <Text style={styles.title}>One last look.</Text>
          <Text style={styles.sub}>
            Pay online with MyFatoorah or choose cash on handover - we&apos;ll take it from there.
          </Text>

          {/* Box summary */}
          <View style={styles.panel}>
            <View style={styles.panelHead}>
              <Text style={styles.panelLabel}>Your box</Text>
              <Text style={styles.panelPrice}>{formatBoxPrice(price)}</Text>
            </View>
            <View style={styles.sizeTabs}>
              {menu.boxes.map((entry) => {
                const active = entry.size === size;
                return (
                  <Pressable
                    key={entry.size}
                    onPress={() => setSize(entry.size)}
                    style={[styles.sizeTab, active && styles.sizeTabActive]}
                    accessibilityRole="button"
                    accessibilityLabel={`${entry.size} puddings for ${formatBoxPrice(entry.price)}`}
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[styles.sizeTabText, active && styles.sizeTabTextActive]}>
                      {entry.size} - {formatBoxPrice(entry.price)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.slots}>
              {slots.map((slot, index) => {
                if (!slot) {
                  return (
                    <View key={`empty-${index}`} style={styles.emptySlot}>
                      <Text style={styles.emptySlotText}>{index + 1}</Text>
                    </View>
                  );
                }
                const pudding = puddingByIdFrom(menu.flavors, slot.flavor);
                return (
                  <Pressable
                    key={`filled-${index}`}
                    onPress={() => {
                      removeAt(index);
                      showToast(`${pudding.name} ${formatLabelFrom(menu.formats, slot.format).toLowerCase()} removed.`);
                    }}
                    style={({ pressed }) => [styles.filledSlotWrap, pressed && { opacity: 0.8 }]}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${pudding.name} ${slot.format} from slot ${index + 1}`}
                  >
                    <View style={styles.filledSlot}>
                      <Image
                        cachePolicy="memory-disk"
                        source={productImage(
                          slot.flavor,
                          pudding.formatDetails?.[slot.format]?.image ?? pudding.image,
                          "list"
                        )}
                        style={styles.filledSlotImage}
                      />
                    </View>
                    <View style={styles.slotFormatDot}>
                      <Text style={styles.slotFormatText}>{slot.format === "pudding" ? "P" : slot.format === "cookie" ? "C" : "R"}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.panelFoot}>
              <Text style={styles.panelCount}>
                {count} of {size} in your box - tap a treat to remove
              </Text>
              {count < size ? (
                <Pressable onPress={() => router.push("/shop")} hitSlop={8}>
                  <Text style={styles.panelLink}>Add more</Text>
                </Pressable>
              ) : (
                <Pressable onPress={clear} hitSlop={8}>
                  <Text style={styles.panelLink}>Clear</Text>
                </Pressable>
              )}
            </View>
          </View>

          {gameGift ? (
            <View style={styles.gameGiftCard}>
              <Text style={styles.rewardEyebrow}>Daily game gift · free add-on</Text>
              <Text style={styles.rewardTitle}>
                {gamePrizeLabel(gameGift, menu)} added for free
              </Text>
              <Text style={styles.rewardSub}>
                Your daily game treat joins this box automatically at 0 QAR. You can use Cult Card
                points on your next box.
              </Text>
            </View>
          ) : null}

          {customer && !gameGift ? (
            <View style={[styles.rewardCard, useReward && styles.rewardCardActive]}>
              <Text style={styles.rewardEyebrow}>Cult Card reward</Text>
              <Text style={styles.rewardTitle}>
                {canRedeemReward
                  ? "Redeem 100 pts for a free extra treat"
                  : `${REWARD_THRESHOLD - customer.points} more pts for a free extra treat`}
              </Text>
              <Text style={styles.rewardSub}>
                {canRedeemReward
                  ? "Any flavour, any format - we'll add it to this box at checkout."
                  : `You have ${customer.points} pts. Hit ${REWARD_THRESHOLD} and redeem it here for any extra treat.`}
              </Text>
              {canRedeemReward ? (
                <>
                  <Pressable
                    onPress={() => {
                      setUseReward((value) => !value);
                      setError(null);
                    }}
                    style={[styles.rewardToggle, useReward && styles.rewardToggleOn]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: useReward }}
                  >
                    <Text style={[styles.rewardToggleText, useReward && styles.rewardToggleTextOn]}>
                      {useReward ? "Free extra treat added - tap to remove" : "Use 100 pts for a free extra treat"}
                    </Text>
                  </Pressable>
                  {useReward ? (
                    <>
                      <Text style={styles.rewardLabel}>Format</Text>
                      <View style={styles.rewardChips}>
                        {menu.formats.map((format) => {
                          const active = rewardFormat === format.id;
                          return (
                            <Pressable
                              key={format.id}
                              onPress={() => setRewardFormat(format.id)}
                              style={[styles.rewardChip, active && styles.rewardChipActive]}
                              accessibilityRole="button"
                              accessibilityState={{ selected: active }}
                            >
                              <Text style={[styles.rewardChipText, active && styles.rewardChipTextActive]}>
                                {format.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                      <Text style={styles.rewardLabel}>Flavour</Text>
                      <View style={styles.rewardChips}>
                        {rewardFlavors.map((flavor) => {
                          const active = rewardFlavor === flavor.id;
                          return (
                            <Pressable
                              key={flavor.id}
                              onPress={() => setRewardFlavor(flavor.id)}
                              style={[styles.rewardChip, active && styles.rewardChipActive]}
                              accessibilityRole="button"
                              accessibilityState={{ selected: active }}
                            >
                              <Text style={[styles.rewardChipText, active && styles.rewardChipTextActive]}>
                                {flavor.name}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </>
                  ) : null}
                </>
              ) : null}
            </View>
          ) : null}

          {/* Fulfilment */}
          <Text style={styles.sectionTitle}>Pick up or delivery?</Text>
          <View style={styles.twoCol}>
            <Pressable
              onPress={() => setFulfillment("pickup")}
              style={[styles.choiceCard, fulfillment === "pickup" && styles.choiceCardActive]}
              accessibilityRole="button"
              accessibilityState={{ selected: fulfillment === "pickup" }}
            >
              <Text style={styles.choiceTitle}>Pick up</Text>
              <Text style={styles.choiceSub}>At the shop - free</Text>
            </Pressable>
            <Pressable
              onPress={() => setFulfillment("delivery")}
              style={[styles.choiceCard, fulfillment === "delivery" && styles.choiceCardActive]}
              accessibilityRole="button"
              accessibilityState={{ selected: fulfillment === "delivery" }}
            >
              <Text style={styles.choiceTitle}>Delivery</Text>
              <Text style={styles.choiceSub}>Doha & around</Text>
            </Pressable>
          </View>

          <Text style={styles.fieldLabel}>Which day?</Text>
          {dayOptions.length ? (
            <View style={styles.windowGrid}>
              {dayOptions.map((option) => {
                const active = selectedDayKey === option.key;
                return (
                  <Pressable
                    key={option.key}
                    onPress={() => setDayKey(option.key)}
                    style={[styles.windowChip, active && styles.windowChipActive]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[styles.windowText, active && styles.windowTextActive]}>
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <Text style={styles.closedNote}>
              We&apos;ve stopped taking orders for today. Check back tomorrow.
            </Text>
          )}

          <Text style={styles.fieldLabel}>Time window</Text>
          {availableSlots.length ? (
            <View style={styles.windowGrid}>
              {availableSlots.map((option) => {
                const active = timeWindow === option;
                return (
                  <Pressable
                    key={option}
                    onPress={() => setSelectedWindow(option)}
                    style={[styles.windowChip, active && styles.windowChipActive]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[styles.windowText, active && styles.windowTextActive]}>
                      {option}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <Text style={styles.closedNote}>No time windows left today. Pick another day.</Text>
          )}

          {fulfillment === "delivery" ? (
            <View>
              {savedAddress ? (
                <View style={styles.savedAddrCard}>
                  <Text style={styles.savedAddrLabel}>Saved delivery address</Text>
                  <Text style={styles.savedAddrText}>{savedAddress.street}</Text>
                  <Text style={styles.savedAddrText}>{savedAddress.city}{savedAddress.zip ? `, ${savedAddress.zip}` : ""}</Text>
                </View>
              ) : null}
              <Text style={styles.fieldLabel}>Street / building</Text>
              <TextInput value={street} onChangeText={setStreet} placeholder={savedAddress?.street || "Street, building, apartment"} placeholderTextColor={Colors.inkFaint} style={styles.input} autoCapitalize="words" />
              <Text style={styles.fieldLabel}>City / area</Text>
              <TextInput value={suburb} onChangeText={setSuburb} placeholder={savedAddress?.city || "e.g. Doha"} placeholderTextColor={Colors.inkFaint} style={styles.input} autoCapitalize="words" accessibilityLabel="Delivery city" />

              <View style={styles.pinCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.pinTitle}>Delivery pin (required)</Text>
                  <Text style={styles.pinBody}>
                    {orderPin ? `Pinned: ${orderPin.lat.toFixed(5)}, ${orderPin.lng.toFixed(5)}` : "Pin your exact delivery location on the map."}
                  </Text>
                </View>
                <Pressable onPress={() => setMapOpen(true)} style={styles.pinBtn} accessibilityRole="button">
                  <Text style={styles.pinBtnText}>{orderPin ? "Change pin" : "Pin on map"}</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {/* Contact */}
          <Text style={styles.sectionTitle}>Who&apos;s it for?</Text>
          <Text style={styles.fieldLabel}>Name</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={customer?.name || "Your name"}
            placeholderTextColor={Colors.inkFaint}
            style={styles.input}
            autoCapitalize="words"
            accessibilityLabel="Name"
          />
          <Text style={styles.fieldLabel}>Instagram handle or phone number</Text>
          <TextInput
            value={contact}
            onChangeText={setContact}
            placeholder={customer?.phone || "@yourhandle or +974 5555 0100"}
            placeholderTextColor={Colors.inkFaint}
            style={styles.input}
            autoCapitalize="none"
            accessibilityLabel="Instagram handle or phone number"
          />
          <Text style={styles.fieldLabel}>Note for the kitchen (optional)</Text>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Allergies, gate codes, a birthday note..."
            placeholderTextColor={Colors.inkFaint}
            style={[styles.input, styles.textArea]}
            multiline
            textAlignVertical="top"
            accessibilityLabel="Note for the kitchen"
          />

          {/* Payment method */}
          <Text style={styles.sectionTitle}>How will you pay?</Text>
          <View style={styles.twoCol}>
            <Pressable
              onPress={() => setPaymentMethod("online")}
              style={[styles.choiceCard, paymentMethod === "online" && styles.choiceCardActive]}
              accessibilityRole="button"
              accessibilityState={{ selected: paymentMethod === "online" }}
            >
              <Text style={styles.choiceTitle}>Online</Text>
              <Text style={styles.choiceSub}>Card, Apple Pay, Google Pay</Text>
            </Pressable>
            <Pressable
              onPress={() => setPaymentMethod("cash")}
              style={[styles.choiceCard, paymentMethod === "cash" && styles.choiceCardActive]}
              accessibilityRole="button"
              accessibilityState={{ selected: paymentMethod === "cash" }}
            >
              <Text style={styles.choiceTitle}>Cash</Text>
              <Text style={styles.choiceSub}>
                Pay on {fulfillment === "delivery" ? "delivery" : "pickup"}
              </Text>
            </Pressable>
          </View>

          <View style={styles.totalCard}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>
                {size}-box{gameGift || (useReward && rewardFlavor) ? " + free treat" : ""}
              </Text>
              <Text style={styles.totalValue}>{formatBoxPrice(price)}</Text>
            </View>
            {fulfillment === "delivery" ? (
              <View style={styles.totalRow}>
                <Text style={styles.totalSub}>Delivery fee</Text>
                <Text style={styles.totalSub}>
                  {deliveryFee ? formatQarCents(deliveryFee) : "Free"}
                </Text>
              </View>
            ) : null}
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalValue}>{formatQarCents(total)}</Text>
            </View>
            <View style={styles.totalRow}>
              <Text style={styles.totalSub}>
                {fulfillment === "pickup" ? "Pick up" : `Delivery - ${orderCity || "Doha"}`}{" "}
                - {qatarDayLabel(selectedDayKey, dayReference)}, {timeWindow}
              </Text>
            </View>
            <View style={styles.totalRow}>
              <Text style={styles.totalSub}>Payment</Text>
              <Text style={styles.totalPay}>
                {paymentMethod === "cash"
                  ? `Cash on ${fulfillment === "delivery" ? "delivery" : "pickup"} - ${formatQarCents(total)}`
                  : "Secure card payment by MyFatoorah"}
              </Text>
            </View>
            {gameGift ? (
              <View style={styles.totalRow}>
                <Text style={styles.totalSub}>
                  Daily game gift: {gamePrizeLabel(gameGift, menu)}
                </Text>
                <Text style={styles.rewardValue}>FREE</Text>
              </View>
            ) : null}
            {useReward && rewardFlavor ? (
              <View style={styles.totalRow}>
                <Text style={styles.totalSub}>
                  Free reward treat: {puddingByIdFrom(menu.flavors, rewardFlavor).name}{" "}
                  {formatLabelFrom(menu.formats, rewardFormat).toLowerCase()}
                </Text>
                <Text style={styles.rewardValue}>-100 pts</Text>
              </View>
            ) : null}
            {customer ? (
              <Text style={styles.earnNote}>
                {useReward
                  ? `You'll redeem ${REWARD_THRESHOLD} pts and earn +${pointsFor(price)} pts with this box.`
                  : `You'll earn +${pointsFor(price)} Cult Card points with this box.`}
              </Text>
            ) : null}
          </View>

          {!menu.takingOrders ? (
            <View style={styles.pausedNote}>
              <Text style={styles.pausedNoteText}>
                The kitchen has paused new orders for a moment. Checkout opens again shortly.
              </Text>
            </View>
          ) : null}
          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <PillButton
            label={
              paying
                ? paymentMethod === "cash"
                  ? "Placing order..."
                  : "Redirecting to payment..."
                : !menu.takingOrders
                  ? "Orders paused"
                  : full
                    ? useReward && !rewardFlavor
                      ? "Choose your free treat"
                      : paymentMethod === "cash"
                        ? `Place order - pay ${formatQarCents(total)} cash`
                        : "Pay & place order"
                    : `Fill ${size - count} more slot${size - count === 1 ? "" : "s"}`
            }
            variant="pink"
            disabled={!full || paying || !menu.takingOrders || (useReward && !rewardFlavor)}
            onPress={handleSend}
            style={{ marginTop: 14 }}
          />
          <Text style={styles.finePrint}>
            {paymentMethod === "cash"
              ? "Cash orders are paid on handover. Prices are in Qatari riyals (QAR) and your box goes to the kitchen as soon as you place it."
              : "Secure payment by MyFatoorah. Prices are in Qatari riyals (QAR) and your box goes to the kitchen once payment is confirmed."}
          </Text>
        </ScrollView>
            <MapPicker visible={mapOpen} initial={orderPin} onClose={() => setMapOpen(false)} onConfirm={(c) => { setPin(c); setMapOpen(false); }} />
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  blank: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 4 },

  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 10,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.line,
    alignItems: "center",
    justifyContent: "center",
    ...Shadow,
  },
  headerBrand: { flex: 1, alignItems: "center" },
  headerSpacer: { width: 40 },

  title: {
    fontFamily: Fonts.display,
    fontSize: 32,
    lineHeight: 34,
    letterSpacing: -1.1,
    color: Colors.ink,
    marginTop: 10,
  },
  sub: {
    fontFamily: Fonts.sans,
    fontSize: 13.5,
    lineHeight: 20,
    color: Colors.inkSoft,
    marginTop: 7,
    maxWidth: 330,
  },

  panel: {
    marginTop: 16,
    backgroundColor: Colors.brown,
    borderRadius: 30,
    padding: 16,
    ...Shadow,
  },
  panelHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
  panelLabel: {
    fontFamily: Fonts.sansBold,
    fontSize: 10,
    letterSpacing: 1.8,
    textTransform: "uppercase",
    color: Colors.pink,
  },
  panelPrice: {
    fontFamily: Fonts.display,
    fontSize: 26,
    letterSpacing: -0.8,
    color: Colors.cream,
  },
  sizeTabs: { flexDirection: "row", gap: 6, marginTop: 10 },
  sizeTab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    borderRadius: Radius.pill,
    backgroundColor: "rgba(253,248,245,0.08)",
  },
  sizeTabActive: { backgroundColor: Colors.pink },
  sizeTabText: { fontFamily: Fonts.sansSemi, fontSize: 12, color: "rgba(253,248,245,0.78)" },
  sizeTabTextActive: { color: Colors.ink, fontFamily: Fonts.sansBold },
  slots: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 14 },
  emptySlot: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "rgba(253,248,245,0.28)",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(253,248,245,0.05)",
  },
  emptySlotText: { fontFamily: Fonts.sansSemi, fontSize: 13.5, color: "rgba(253,248,245,0.45)" },
  filledSlotWrap: { width: 52, height: 52, alignItems: "center", justifyContent: "center" },
  filledSlot: {
    width: 52,
    height: 52,
    borderRadius: 26,
    overflow: "hidden",
    backgroundColor: Colors.cream,
    borderWidth: 2,
    borderColor: Colors.pink,
  },
  filledSlotImage: { width: "100%", height: "100%" },
  slotFormatDot: { position: "absolute", right: -2, bottom: -2, width: 24, height: 24, borderRadius: 12, backgroundColor: Colors.ink, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: Colors.pink },
  slotFormatText: { fontFamily: Fonts.sansBold, fontSize: 12, color: Colors.pink },
  panelFoot: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginTop: 12,
  },
  panelCount: {
    fontFamily: Fonts.sansMedium,
    fontSize: 11,
    color: "rgba(253,248,245,0.65)",
    flexShrink: 1,
  },
  panelLink: { fontFamily: Fonts.sansSemi, fontSize: 11.5, color: Colors.pink },

  sectionTitle: {
    fontFamily: Fonts.display,
    fontSize: 21,
    letterSpacing: -0.5,
    color: Colors.ink,
    marginTop: 26,
    marginBottom: 10,
  },
  fieldLabel: {
    fontFamily: Fonts.sansBold,
    fontSize: 10,
    letterSpacing: 1.5,
    textTransform: "uppercase",
    color: Colors.inkSoft,
    marginTop: 14,
    marginBottom: 6,
  },
  twoCol: { flexDirection: "row", gap: 9 },
  choiceCard: {
    flex: 1,
    backgroundColor: Colors.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.line,
    padding: 13,
  },
  choiceCardActive: { backgroundColor: Colors.pink, borderColor: Colors.pink },
  choiceTitle: { fontFamily: Fonts.sansBold, fontSize: 13.5, color: Colors.ink },
  choiceSub: { fontFamily: Fonts.sansMedium, fontSize: 11, color: Colors.inkSoft, marginTop: 2 },
  pillChoice: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 11,
    borderRadius: Radius.pill,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.line,
  },
  pillChoiceActive: { backgroundColor: Colors.ink, borderColor: Colors.ink },
  pillChoiceText: { fontFamily: Fonts.sansSemi, fontSize: 13, color: Colors.ink },
  pillChoiceTextActive: { color: Colors.cream },
  windowGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  windowChip: {
    width: "48%",
    alignItems: "center",
    paddingVertical: 11,
    borderRadius: Radius.pill,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.line,
  },
  windowChipActive: { backgroundColor: Colors.pink, borderColor: Colors.pink },
  windowText: { fontFamily: Fonts.sansSemi, fontSize: 12.5, color: Colors.inkSoft },
  windowTextActive: { color: Colors.ink, fontFamily: Fonts.sansBold },
  closedNote: {
    fontFamily: Fonts.sans,
    fontSize: 12.5,
    lineHeight: 18,
    color: Colors.inkSoft,
    backgroundColor: Colors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.line,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },

  input: { ...InputStyle },
  textArea: { height: 88, paddingTop: 12 },

  totalCard: {
    marginTop: 22,
    backgroundColor: Colors.white,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: Colors.line,
    padding: 16,
    gap: 6,
    ...Shadow,
  },
  totalRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 10 },
  totalLabel: { fontFamily: Fonts.sansBold, fontSize: 15, color: Colors.ink },
  totalValue: { fontFamily: Fonts.display, fontSize: 22, color: Colors.ink, letterSpacing: -0.6 },
  totalSub: { fontFamily: Fonts.sans, fontSize: 12, color: Colors.inkSoft, flex: 1 },
  totalPay: { fontFamily: Fonts.sansSemi, fontSize: 12, color: Colors.raspberryInk },
  earnNote: {
    fontFamily: Fonts.sansSemi,
    fontSize: 11.5,
    color: Colors.raspberryInk,
    marginTop: 4,
  },
  gameGiftCard: {
    marginTop: 16,
    backgroundColor: Colors.butter,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(74,18,48,0.1)",
    padding: 16,
    ...Shadow,
  },
  rewardCard: {
    marginTop: 16,
    backgroundColor: Colors.white,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: Colors.line,
    padding: 16,
    ...Shadow,
  },
  rewardCardActive: { borderColor: Colors.pinkDeep, backgroundColor: "#fff7fc" },
  rewardEyebrow: {
    fontFamily: Fonts.sansBold,
    fontSize: 10,
    letterSpacing: 1.6,
    textTransform: "uppercase",
    color: Colors.raspberryInk,
  },
  rewardTitle: {
    fontFamily: Fonts.display,
    fontSize: 19,
    letterSpacing: -0.4,
    color: Colors.ink,
    marginTop: 4,
  },
  rewardSub: { fontFamily: Fonts.sans, fontSize: 12, lineHeight: 17.5, color: Colors.inkSoft, marginTop: 4 },
  rewardToggle: {
    marginTop: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: Radius.pill,
    backgroundColor: Colors.ink,
  },
  rewardToggleOn: { backgroundColor: Colors.pink },
  rewardToggleText: {
    fontFamily: Fonts.sansBold,
    fontSize: 12.5,
    color: Colors.cream,
    textAlign: "center",
  },
  rewardToggleTextOn: { color: Colors.ink },
  rewardLabel: {
    fontFamily: Fonts.sansBold,
    fontSize: 10,
    letterSpacing: 1.5,
    textTransform: "uppercase",
    color: Colors.inkSoft,
    marginTop: 14,
    marginBottom: 6,
  },
  rewardChips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  rewardChip: {
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.paper,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  rewardChipActive: { backgroundColor: Colors.ink, borderColor: Colors.ink },
  rewardChipText: { fontFamily: Fonts.sansSemi, fontSize: 12, color: Colors.ink },
  rewardChipTextActive: { color: Colors.cream, fontFamily: Fonts.sansBold },
  rewardValue: { fontFamily: Fonts.sansBold, fontSize: 12.5, color: Colors.raspberryInk },
  rewardNote: {
    fontFamily: Fonts.sansSemi,
    fontSize: 12,
    lineHeight: 17,
    color: Colors.pink,
    marginTop: 16,
  },
  savedAddrCard: { marginTop: 12, backgroundColor: '#f6e4ec', borderRadius: 18, padding: 14 },
  savedAddrLabel: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1.4, textTransform: 'uppercase', color: '#7d2c50' },
  savedAddrText: { fontFamily: 'Inter_400Regular', fontSize: 12.5, lineHeight: 18, color: '#3d231d', marginTop: 4 },
  savedAddrPin: { fontFamily: 'Inter_600SemiBold', fontSize: 11.5, color: '#7a5a50', marginTop: 6 },
  pinCard: { marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#f6e4ec', borderRadius: 18, padding: 14 },
  pinTitle: { fontFamily: 'Inter_700Bold', fontSize: 12.5, color: '#3d231d' },
  pinBody: { fontFamily: 'Inter_400Regular', fontSize: 11.5, lineHeight: 16.5, color: '#7a5a50', marginTop: 3 },
  pinBtn: { backgroundColor: '#3d231d', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 10 },
  pinBtnText: { fontFamily: 'Inter_600SemiBold', fontSize: 12, color: '#eeb7d6' },
  pausedNote: {
    marginTop: 12,
    backgroundColor: Colors.butter,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  pausedNoteText: { fontFamily: Fonts.sansSemi, fontSize: 12, lineHeight: 18, color: Colors.ink },
  errorText: {
    fontFamily: Fonts.sansSemi,
    fontSize: 12.5,
    color: Colors.danger,
    marginTop: 12,
    lineHeight: 18,
  },
  finePrint: {
    fontFamily: Fonts.sans,
    fontSize: 10.5,
    lineHeight: 15.5,
    color: Colors.inkFaint,
    textAlign: "center",
    marginTop: 10,
  },

  emptyWrap: { flex: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 32 },
  emptyTitle: {
    fontFamily: Fonts.display,
    fontSize: 26,
    letterSpacing: -0.7,
    color: Colors.ink,
    textAlign: "center",
  },
  emptyBody: {
    fontFamily: Fonts.sans,
    fontSize: 13.5,
    lineHeight: 20,
    color: Colors.inkSoft,
    textAlign: "center",
    marginTop: 8,
  },
  gateLink: { marginTop: 16, paddingVertical: 8 },
  gateLinkText: {
    fontFamily: Fonts.sansSemi,
    fontSize: 13,
    color: Colors.ink,
    textDecorationLine: "underline",
  },

  sentCard: {
    backgroundColor: Colors.brown,
    borderRadius: 32,
    padding: 20,
    alignItems: "flex-start",
    ...Shadow,
  },
  sentTick: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.pink,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  sentTickText: { fontFamily: Fonts.sansBold, fontSize: 22, color: Colors.ink },
  sentTitle: {
    fontFamily: Fonts.display,
    fontSize: 32,
    letterSpacing: -1.1,
    color: Colors.cream,
    marginTop: 12,
  },
  sentBody: {
    fontFamily: Fonts.sans,
    fontSize: 13.5,
    lineHeight: 20,
    color: "rgba(253,248,245,0.75)",
    marginTop: 8,
  },
  codeBox: {
    alignSelf: "stretch",
    backgroundColor: Colors.pink,
    borderRadius: 22,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginTop: 18,
    alignItems: "center",
  },
  codeLabel: {
    fontFamily: Fonts.sansBold,
    fontSize: 9.5,
    letterSpacing: 1.6,
    textTransform: "uppercase",
    color: Colors.raspberryInk,
  },
  codeValue: {
    fontFamily: Fonts.display,
    fontSize: 36,
    letterSpacing: -1,
    color: Colors.ink,
    marginTop: 2,
  },
  sentRows: { alignSelf: "stretch", marginTop: 16, gap: 8 },
  sentRow: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  sentRowLabel: { fontFamily: Fonts.sansMedium, fontSize: 12, color: "rgba(253,248,245,0.55)" },
  sentRowValue: {
    fontFamily: Fonts.sansSemi,
    fontSize: 12.5,
    color: Colors.cream,
    flexShrink: 1,
    textAlign: "right",
  },
  sentPuddings: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginTop: 16 },
  sentPudding: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(253,248,245,0.08)",
    borderRadius: Radius.pill,
    paddingVertical: 4,
    paddingLeft: 4,
    paddingRight: 10,
  },
  sentPuddingImage: { width: 24, height: 24, borderRadius: 12, backgroundColor: Colors.cream },
  sentPuddingText: { fontFamily: Fonts.sansSemi, fontSize: 11, color: Colors.cream },
  pointsNote: {
    fontFamily: Fonts.sansSemi,
    fontSize: 12,
    lineHeight: 17,
    color: Colors.pink,
    marginTop: 16,
  },
  syncNote: {
    fontFamily: Fonts.sansSemi,
    fontSize: 12,
    lineHeight: 17,
    color: Colors.butter,
    marginTop: 16,
  },
});



