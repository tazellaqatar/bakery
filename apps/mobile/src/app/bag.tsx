import { useMemo, useState, type ReactNode } from "react";
import { useRouter } from "expo-router";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import {
  BAKERY,
  FREE_DELIVERY_OVER,
  PRODUCTS,
  buildOrder,
  cartSubtotal,
  currentDrop,
  deliveryFeeFor,
  detailCartLines,
  formatPrice,
  generateFulfillmentSlots,
  groupSlotsByDay,
  nextOrderId,
  orderTotals,
  type FulfillmentType,
  type Order,
} from "@bakery/shared";
import { Colors, Fonts, Radius, Shell, Shadow } from "@/constants/theme";
import {
  daysToOrderClose,
  isOrderingOpen,
  lastOrderDayLabel,
  slotDaysAhead,
} from "@/lib/drop";
import { useCart } from "@/context/cart";
import { useOrders } from "@/context/orders";
import { useSession } from "@/context/session";
import { Eyebrow } from "@/components/eyebrow";
import { PillButton } from "@/components/cta";
import { PageHeader } from "@/components/page-header";
import { Screen } from "@/components/screen";
import { Stepper } from "@/components/stepper";
import { CartIcon, CheckIcon } from "@/components/icons";
import { productImage } from "@/lib/product-images";

function Panel({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.panelShell, style]}>
      <View style={styles.panelCore}>{children}</View>
    </View>
  );
}

function Field({
  label,
  style,
  ...props
}: TextInputProps & { label: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        placeholderTextColor={Colors.cocoaFaint}
        style={[styles.input, style]}
        {...props}
      />
    </View>
  );
}

export default function BagScreen() {
  const router = useRouter();
  const { lines, setQuantity, clear, count } = useCart();
  const { customer, addPoints } = useSession();
  const { orders, placeOrder } = useOrders();

  const drop = currentDrop();
  const orderingOpen = isOrderingOpen(drop);
  const daysLeft = daysToOrderClose(drop);
  const orderBy = lastOrderDayLabel(drop);

  const [fulfillment, setFulfillment] = useState<FulfillmentType>("delivery");
  const groups = useMemo(
    () => groupSlotsByDay(generateFulfillmentSlots(new Date(), slotDaysAhead(drop))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const [selectedDay, setSelectedDay] = useState(groups[0]?.dayLabel ?? "");
  const [slotId, setSlotId] = useState(groups[0]?.slots[0]?.id ?? "");
  const [form, setForm] = useState({
    name: customer?.name ?? "",
    email: customer?.email ?? "",
    phone: customer?.phone ?? "",
    note: "",
  });
  const savedAddresses = customer?.addresses ?? [];
  const [addressChoice, setAddressChoice] = useState<number | "new" | null>(
    savedAddresses.length > 0 ? null : "new"
  );
  const [addressConfirmed, setAddressConfirmed] = useState(false);
  const [address, setAddress] = useState({
    street: "",
    city: "Portland",
    zip: "",
    instructions: "",
  });
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");

  const detailed = detailCartLines(lines, PRODUCTS);
  const subtotal = cartSubtotal(detailed);
  const fee = fulfillment === "delivery" ? deliveryFeeFor(subtotal) : 0;
  const totals = orderTotals(subtotal, fee);
  const selectedGroup = groups.find((group) => group.dayLabel === selectedDay) ?? groups[0];
  const selectedSlot = groups.flatMap((group) => group.slots).find((slot) => slot.id === slotId);
  const selectedLabel = selectedSlot
    ? `${selectedSlot.dayLabel} · ${selectedSlot.label}`
    : "Choose a time";
  const chosenAddress =
    addressChoice === null
      ? undefined
      : addressChoice === "new"
        ? {
            label: "Delivery",
            street: address.street.trim(),
            city: address.city.trim(),
            zip: address.zip.trim(),
            instructions: address.instructions.trim() || undefined,
          }
        : savedAddresses[addressChoice];

  const placeOrderNow = () => {
    if (!slotId || !form.name.trim() || !form.email.trim() || !form.phone.trim()) {
      setError(
        fulfillment === "delivery"
          ? "Pick a delivery time and fill in your name, email and phone."
          : "Pick a pickup time and fill in your name, email and phone."
      );
      return;
    }
    if (fulfillment === "delivery") {
      if (addressChoice === null) {
        setError("Choose a delivery address.");
        return;
      }
      if (
        addressChoice === "new" &&
        (!address.street.trim() || !address.city.trim() || !address.zip.trim())
      ) {
        setError("Enter the street, city and ZIP for the delivery address.");
        return;
      }
      if (!addressConfirmed) {
        setError("Confirm that the delivery address is right.");
        return;
      }
    }
    const order = buildOrder({
      id: nextOrderId(orders.map((entry) => entry.id)),
      lines,
      customer: {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        note: form.note.trim() || undefined,
      },
      fulfillment,
      deliveryAddress: fulfillment === "delivery" ? chosenAddress : undefined,
      fulfillmentAt: new Date(slotId),
    });
    placeOrder(order);
    if (customer) addPoints(order.pointsEarned);
    clear();
    setPlacedOrder(order);
  };

  if (placedOrder) {
    return (
      <Screen>
        <PageHeader subtitle="Order confirmed" title="Thank you." />
        <ScrollView contentContainerStyle={styles.successWrap} showsVerticalScrollIndicator={false}>
          <View style={styles.successShell}>
            <View style={styles.successCore}>
              <Eyebrow tone="light">Order confirmed</Eyebrow>
              <Text style={styles.successTitle}>Order placed.</Text>
              <Text style={styles.successBody}>
                {placedOrder.id} · {placedOrder.fulfillment === "delivery" ? "Delivery" : "Pickup"}{" "}
                {placedOrder.fulfillmentLabel}
              </Text>
              <Text style={styles.successBody}>
                Pay on delivery or at the counter. +{placedOrder.pointsEarned} loyalty points
                added.
              </Text>
              <PillButton
                variant="paper"
                label="View my order"
                onPress={() => router.push(`/order/${placedOrder.id}`)}
                style={{ marginTop: 18, alignSelf: "flex-start" }}
              />
            </View>
          </View>
          <Pressable
            onPress={() => router.push("/menu")}
            hitSlop={8}
            style={{ alignSelf: "center", marginTop: 18 }}
          >
            <Text style={styles.textLink}>Back to the menu</Text>
          </Pressable>
        </ScrollView>
      </Screen>
    );
  }

  if (detailed.length === 0) {
    return (
      <Screen>
        <PageHeader subtitle="Checkout" title="Your bag" />
        <ScrollView contentContainerStyle={styles.emptyWrap} showsVerticalScrollIndicator={false}>
          <Panel style={{ marginTop: 18 }}>
            <View style={styles.emptyCore}>
              <View style={styles.emptyIcon}>
                <CartIcon color={Colors.berry} size={26} />
              </View>
              <Text style={styles.emptyTitle}>Your bag is empty.</Text>
              <Text style={styles.emptyBody}>
                {orderingOpen
                  ? `Pick something from Drop #${drop.number}. Ordering stays open until ${orderBy}.`
                  : `Ordering is closed for Drop #${drop.number}. Check the menu for the next drop.`}
              </Text>
              <PillButton
                label="Browse the menu"
                onPress={() => router.push("/menu")}
                style={{ marginTop: 16 }}
              />
            </View>
          </Panel>
        </ScrollView>
      </Screen>
    );
  }

  return (
    <Screen>
      <PageHeader
        subtitle="Checkout"
        title="Your bag"
        right={
          <View style={styles.countPill}>
            <Text style={styles.countText}>
              {count} item{count === 1 ? "" : "s"}
            </Text>
          </View>
        }
      />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.deadlineLine}>
          {orderingOpen
            ? `Drop #${drop.number} · order by ${orderBy} · ${daysLeft} day${daysLeft === 1 ? "" : "s"} left`
            : `Ordering closed · drop ends ${orderBy}`}
        </Text>

        {/* Order date stays visible at the top */}
        <View style={styles.dateStrip}>
          <Text style={styles.dateStripLabel}>Order date</Text>
          <Text style={styles.dateStripValue}>{selectedLabel}</Text>
        </View>

        {/* Items */}
        <Text style={styles.sectionTitle}>In your bag</Text>
        <Panel>
          {detailed.map((line, index) => {
            const image = productImage(line.productId);
            return (
              <View
                key={line.productId}
                style={[styles.itemRow, index === detailed.length - 1 && { borderBottomWidth: 0 }]}
              >
                <View style={styles.itemThumb}>
                  {image ? (
                    <Image source={image} style={styles.itemImage} resizeMode="contain" />
                  ) : (
                    <Text style={{ fontSize: 24 }}>{line.product.emoji}</Text>
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemName} numberOfLines={1}>
                    {line.product.name}
                  </Text>
                  <Text style={styles.itemEach}>{formatPrice(line.product.price)} each</Text>
                  <View style={{ marginTop: 8, alignSelf: "flex-start" }}>
                    <Stepper
                      compact
                      value={line.quantity}
                      onDecrement={() => setQuantity(line.productId, line.quantity - 1)}
                      onIncrement={() => setQuantity(line.productId, line.quantity + 1)}
                    />
                  </View>
                </View>
                <Text style={styles.itemTotal}>{formatPrice(line.lineTotal)}</Text>
              </View>
            );
          })}
        </Panel>

        {/* When */}
        <Text style={styles.sectionTitle}>When do you want it?</Text>
        <Panel>
          <View style={styles.segment}>
            <Pressable
              onPress={() => setFulfillment("delivery")}
              style={[styles.segmentItem, fulfillment === "delivery" && styles.segmentItemActive]}
              accessibilityRole="button"
              accessibilityLabel="Delivery"
            >
              <Text
                style={[
                  styles.segmentText,
                  fulfillment === "delivery" && styles.segmentTextActive,
                ]}
              >
                Delivery
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setFulfillment("pickup")}
              style={[styles.segmentItem, fulfillment === "pickup" && styles.segmentItemActive]}
              accessibilityRole="button"
              accessibilityLabel="Pickup"
            >
              <Text
                style={[styles.segmentText, fulfillment === "pickup" && styles.segmentTextActive]}
              >
                Pickup
              </Text>
            </Pressable>
          </View>
          <Text style={styles.fulfillmentHint}>
            {fulfillment === "delivery"
              ? `Free delivery over ${formatPrice(FREE_DELIVERY_OVER)} · otherwise ${formatPrice(499)}. Mondays are closed.`
              : `Pick up at ${BAKERY.address}. Mondays are closed.`}
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.dayRow}
          >
            {groups.map((group) => {
              const active = group.dayLabel === selectedDay;
              return (
                <Pressable
                  key={group.dayLabel}
                  onPress={() => {
                    setSelectedDay(group.dayLabel);
                    setSlotId(group.slots[0]?.id ?? "");
                  }}
                  style={[styles.chip, active && styles.chipDayActive]}
                  accessibilityRole="button"
                  accessibilityLabel={`Order for ${group.dayLabel}`}
                >
                  <Text style={[styles.chipText, active && styles.chipDayTextActive]}>
                    {group.dayLabel}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.timeGrid}>
            {(selectedGroup?.slots ?? []).map((slot) => {
              const active = slot.id === slotId;
              return (
                <Pressable
                  key={slot.id}
                  onPress={() => setSlotId(slot.id)}
                  style={[styles.chip, styles.timeChip, active && styles.chipTimeActive]}
                  accessibilityRole="button"
                  accessibilityLabel={`${selectedGroup?.dayLabel} at ${slot.label}`}
                >
                  <Text style={[styles.chipText, active && styles.chipTimeTextActive]}>
                    {slot.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Panel>

        {/* Delivery address */}
        {fulfillment === "delivery" && (
          <>
            <Text style={styles.sectionTitle}>Delivery address</Text>
            <Panel>
              {savedAddresses.map((saved, index) => {
                const active = addressChoice === index;
                return (
                  <Pressable
                    key={`${saved.street}-${index}`}
                    onPress={() => {
                      setAddressChoice(index);
                      setAddressConfirmed(false);
                      setError("");
                    }}
                    style={[styles.addressOption, active && styles.addressOptionActive]}
                    accessibilityRole="button"
                    accessibilityLabel={`Use ${saved.label ?? "saved"} address, ${saved.street}`}
                    accessibilityState={{ selected: active }}
                  >
                    <View style={[styles.radio, active && styles.radioActive]}>
                      {active && <View style={styles.radioDot} />}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.addressOptionLabel}>{saved.label ?? "Saved address"}</Text>
                      <Text style={styles.addressOptionLine}>{saved.street}</Text>
                      <Text style={styles.addressOptionLine}>
                        {saved.city}, OR {saved.zip}
                      </Text>
                      {saved.instructions ? (
                        <Text style={styles.addressOptionNote}>{saved.instructions}</Text>
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}

              <Pressable
                onPress={() => {
                  setAddressChoice("new");
                  setAddressConfirmed(false);
                  setError("");
                }}
                style={[
                  styles.addressOption,
                  savedAddresses.length === 0 && { marginTop: 0 },
                  addressChoice === "new" && styles.addressOptionActive,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Use another address"
                accessibilityState={{ selected: addressChoice === "new" }}
              >
                <View style={[styles.radio, addressChoice === "new" && styles.radioActive]}>
                  {addressChoice === "new" && <View style={styles.radioDot} />}
                </View>
                <Text style={styles.addressOptionLabel}>Use another address</Text>
              </Pressable>

              {addressChoice === "new" && (
                <View style={styles.newAddressFields}>
                  <Field
                    label="Street address"
                    value={address.street}
                    onChangeText={(street) => {
                      setAddress({ ...address, street });
                      setAddressConfirmed(false);
                    }}
                    placeholder="Street and apartment"
                  />
                  <View style={styles.cityRow}>
                    <View style={{ flex: 1 }}>
                      <Field
                        label="City"
                        value={address.city}
                        onChangeText={(city) => {
                          setAddress({ ...address, city });
                          setAddressConfirmed(false);
                        }}
                        placeholder="Portland"
                      />
                    </View>
                    <View style={{ width: 96 }}>
                      <Field
                        label="ZIP"
                        value={address.zip}
                        onChangeText={(zip) => {
                          setAddress({ ...address, zip });
                          setAddressConfirmed(false);
                        }}
                        placeholder="97205"
                        keyboardType="number-pad"
                      />
                    </View>
                  </View>
                  <Field
                    label="Delivery instructions (optional)"
                    value={address.instructions}
                    onChangeText={(instructions) => setAddress({ ...address, instructions })}
                    placeholder="Gate code, leave at door…"
                  />
                </View>
              )}

              {addressChoice !== null && (
                <Pressable
                  onPress={() => {
                    setAddressConfirmed((value) => !value);
                    setError("");
                  }}
                  style={styles.confirmRow}
                  accessibilityRole="button"
                  accessibilityLabel="Confirm this is the right delivery address"
                  accessibilityState={{ checked: addressConfirmed }}
                >
                  <View style={[styles.checkbox, addressConfirmed && styles.checkboxOn]}>
                    {addressConfirmed && <CheckIcon color={Colors.white} size={11} />}
                  </View>
                  <Text style={styles.confirmText}>
                    I confirm this is the right delivery address.
                  </Text>
                </Pressable>
              )}
            </Panel>
          </>
        )}

        {/* Details */}
        <Text style={styles.sectionTitle}>Your details</Text>
        <Panel>
          <Field
            label="Full name"
            value={form.name}
            onChangeText={(name) => setForm({ ...form, name })}
            placeholder="Maya Chen"
          />
          <Field
            label="Email"
            value={form.email}
            onChangeText={(email) => setForm({ ...form, email })}
            placeholder="you@example.com"
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <Field
            label="Phone"
            value={form.phone}
            onChangeText={(phone) => setForm({ ...form, phone })}
            placeholder="(503) 555-0100"
            keyboardType="phone-pad"
          />
          <Field
            label="Notes for the bakery (optional)"
            value={form.note}
            onChangeText={(note) => setForm({ ...form, note })}
            placeholder="Allergies, gift note…"
            multiline
            style={{ minHeight: 56, textAlignVertical: "top" }}
          />
        </Panel>

        {/* Summary */}
        <Text style={styles.sectionTitle}>Summary</Text>
        <Panel>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Subtotal</Text>
            <Text style={styles.summaryValue}>{formatPrice(totals.subtotal)}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Tax</Text>
            <Text style={styles.summaryValue}>{formatPrice(totals.tax)}</Text>
          </View>
          {fulfillment === "delivery" && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Delivery</Text>
              <Text style={styles.summaryValue}>
                {totals.deliveryFee === 0 ? "Free" : formatPrice(totals.deliveryFee)}
              </Text>
            </View>
          )}
          {fulfillment === "delivery" && chosenAddress && chosenAddress.street !== "" && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Deliver to</Text>
              <Text style={[styles.summaryValue, { flex: 1 }]} numberOfLines={2}>
                {chosenAddress.street}, {chosenAddress.city} {chosenAddress.zip}
              </Text>
            </View>
          )}
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>
              {fulfillment === "delivery" ? "Delivery time" : "Pickup time"}
            </Text>
            <Text style={styles.summaryValue}>{selectedLabel}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>{formatPrice(totals.total)}</Text>
          </View>

          {error !== "" && <Text style={styles.error}>{error}</Text>}

          <PillButton
            label={`Place order · ${formatPrice(totals.total)}`}
            onPress={placeOrderNow}
            style={{ alignSelf: "stretch", marginTop: 14 }}
          />
        </Panel>
        <Text style={styles.hint}>
          Demo checkout — pay on delivery or at pickup, no card needed.
        </Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 60 },
  countPill: {
    backgroundColor: Colors.blush,
    borderRadius: Radius.pill,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  countText: { fontFamily: Fonts.sansSemi, fontSize: 10.5, color: Colors.caramelDark },
  deadlineLine: {
    fontFamily: Fonts.sansMedium,
    fontSize: 11.5,
    color: Colors.cocoaSoft,
    marginBottom: 10,
  },
  dateStrip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: Colors.white,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.line,
    paddingHorizontal: 15,
    paddingVertical: 11,
    ...Shadow,
  },
  dateStripLabel: {
    fontFamily: Fonts.sansSemi,
    fontSize: 9.5,
    letterSpacing: 1.3,
    textTransform: "uppercase",
    color: Colors.cocoaSoft,
  },
  dateStripValue: { fontFamily: Fonts.sansSemi, fontSize: 12.5, color: Colors.cocoa },

  sectionTitle: {
    fontFamily: Fonts.sansBold,
    fontSize: 14.5,
    color: Colors.cocoa,
    marginTop: 22,
    marginBottom: 10,
    letterSpacing: -0.1,
  },
  panelShell: {
    ...Shell,
    borderRadius: 30,
    backgroundColor: Colors.blushSoft,
  },
  panelCore: {
    backgroundColor: Colors.white,
    borderRadius: 26,
    padding: 14,
    ...Shadow,
  },

  itemRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.blushSoft,
  },
  itemThumb: {
    width: 58,
    height: 58,
    backgroundColor: Colors.paper,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  itemImage: { width: "100%", height: "100%" },
  itemName: {
    fontFamily: Fonts.sansSemi,
    fontSize: 13.5,
    color: Colors.cocoa,
    letterSpacing: -0.1,
  },
  itemEach: { fontFamily: Fonts.sans, fontSize: 10.5, color: Colors.cocoaSoft, marginTop: 2 },
  itemTotal: { fontFamily: Fonts.sansBold, fontSize: 13.5, color: Colors.cocoa },

  segment: {
    flexDirection: "row",
    backgroundColor: Colors.paper,
    borderRadius: Radius.pill,
    padding: 4,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 9,
    borderRadius: Radius.pill,
  },
  segmentItemActive: { backgroundColor: Colors.berry },
  segmentText: { fontFamily: Fonts.sansMedium, fontSize: 12.5, color: Colors.cocoaSoft },
  segmentTextActive: { fontFamily: Fonts.sansSemi, color: Colors.white },
  fulfillmentHint: {
    fontFamily: Fonts.sans,
    fontSize: 10.5,
    lineHeight: 16,
    color: Colors.cocoaSoft,
    marginTop: 10,
  },
  dayRow: { gap: 8, paddingTop: 12, paddingRight: 4 },
  timeGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  chip: {
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.pill,
    paddingHorizontal: 13,
    paddingVertical: 8,
    backgroundColor: Colors.white,
  },
  chipText: { fontFamily: Fonts.sansMedium, fontSize: 11.5, color: Colors.cocoaSoft },
  chipDayActive: { backgroundColor: Colors.cocoa, borderColor: Colors.cocoa },
  chipDayTextActive: { fontFamily: Fonts.sansSemi, color: Colors.paper },
  timeChip: { paddingHorizontal: 11, paddingVertical: 7 },
  chipTimeActive: { backgroundColor: Colors.berry, borderColor: Colors.berry },
  chipTimeTextActive: { fontFamily: Fonts.sansSemi, color: Colors.white },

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
  addressOption: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.paper,
    borderRadius: 16,
    padding: 12,
    marginTop: 8,
  },
  addressOptionActive: { borderColor: Colors.berry, backgroundColor: Colors.blushSoft },
  radio: {
    width: 18,
    height: 18,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
    borderColor: Colors.cocoaFaint,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  radioActive: { borderColor: Colors.berry },
  radioDot: { width: 9, height: 9, borderRadius: Radius.pill, backgroundColor: Colors.berry },
  addressOptionLabel: {
    fontFamily: Fonts.sansSemi,
    fontSize: 12.5,
    color: Colors.cocoa,
  },
  addressOptionLine: {
    fontFamily: Fonts.sans,
    fontSize: 11.5,
    color: Colors.cocoaSoft,
    marginTop: 2,
  },
  addressOptionNote: {
    fontFamily: Fonts.sans,
    fontSize: 10.5,
    color: Colors.cocoaFaint,
    marginTop: 3,
  },
  newAddressFields: { marginTop: 4 },
  confirmRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.blushSoft,
  },
  checkbox: {
    width: 21,
    height: 21,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: Colors.cocoaFaint,
    backgroundColor: Colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxOn: { backgroundColor: Colors.berry, borderColor: Colors.berry },
  confirmText: {
    flex: 1,
    fontFamily: Fonts.sansMedium,
    fontSize: 11.5,
    lineHeight: 16,
    color: Colors.cocoa,
  },

  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    gap: 12,
    marginBottom: 7,
  },
  summaryLabel: { fontFamily: Fonts.sans, fontSize: 12, color: Colors.cocoaSoft },
  summaryValue: {
    fontFamily: Fonts.sansMedium,
    fontSize: 12,
    color: Colors.cocoa,
    textAlign: "right",
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    borderTopWidth: 1,
    borderTopColor: Colors.line,
    paddingTop: 11,
    marginTop: 3,
  },
  totalLabel: { fontFamily: Fonts.sansBold, fontSize: 15, color: Colors.cocoa },
  totalValue: { fontFamily: Fonts.sansHeavy, fontSize: 20, color: Colors.cocoa },
  error: {
    fontFamily: Fonts.sansMedium,
    fontSize: 11.5,
    lineHeight: 17,
    color: Colors.berry,
    marginTop: 12,
  },
  hint: {
    textAlign: "center",
    fontFamily: Fonts.sans,
    fontSize: 10.5,
    color: Colors.cocoaSoft,
    marginTop: 12,
  },

  emptyWrap: { paddingHorizontal: 20, paddingBottom: 60 },
  emptyCore: { alignItems: "center", padding: 14, paddingBottom: 18 },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: Radius.pill,
    backgroundColor: Colors.blush,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  emptyTitle: { fontFamily: Fonts.sansBold, fontSize: 18, color: Colors.cocoa },
  emptyBody: {
    fontFamily: Fonts.sans,
    fontSize: 12.5,
    lineHeight: 19,
    color: Colors.cocoaSoft,
    textAlign: "center",
    marginTop: 6,
  },

  successWrap: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 60 },
  successShell: {
    backgroundColor: Colors.blushSoft,
    borderRadius: 32,
    padding: 4,
    borderWidth: 1,
    borderColor: "rgba(194,56,95,0.07)",
  },
  successCore: {
    backgroundColor: Colors.berry,
    borderRadius: 28,
    padding: 20,
  },
  successTitle: {
    fontFamily: Fonts.sansHeavy,
    fontSize: 26,
    color: Colors.paper,
    letterSpacing: -0.4,
    marginTop: 12,
    marginBottom: 8,
  },
  successBody: {
    fontFamily: Fonts.sans,
    fontSize: 12.5,
    lineHeight: 19,
    color: "rgba(255,248,244,0.9)",
    marginTop: 4,
  },
  textLink: { fontFamily: Fonts.sansSemi, fontSize: 12.5, color: Colors.berry },
});
