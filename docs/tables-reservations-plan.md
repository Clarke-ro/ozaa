# Tables page and reservations: the plan

Sketched 8 Dec 2026. Clarke's answers came on 9 Dec 2026 (section 8). The checklist is BUILD.md Phase 9b. The exact fields are in `api/openapi.yaml` (tags `owner-tables` and `owner-reservations`).

## 1. What changes

- **Tables page (Floor)** is laid out like Clarke's picture: a booking list on the left, "Manage Tables" with area tabs, a legend and a floor plan on the right.
- **Tables** get an **area** (Main Dining, Terrace, Outdoor) and a **seat count**. The plan draws wide tables for 5 or more seats and square ones for 4 or fewer, with chairs around them.
- **Reservations** are new: staff add a booking for a day, time, table and party size, with the guest's name and phone. They can edit, cancel, mark a no-show, or seat it.
- **Deposits** are the owner's choice in Settings > Reservations: off, an amount per guest, or one amount per booking. Staff mark a deposit paid (cash, card machine, bank transfer, MoMo to the merchant number) or refunded. Cravins never holds the money. On a booking card, as in the picture, a paid deposit reads "Payment" with a green tick and a due one reads "Unpaid"; with no deposit the label is left out.

On a phone (under 840 px) the two columns become two tabs: "Bookings" and "Plan".

## 2. Look

The floor plan follows the picture: a soft grey canvas, rounded tables tinted by status, "Table #1" and a people icon with the count, chairs around each table, wide tables for big parties and small square ones for 2 to 4.

Tables are placed automatically, row by row in table order, like the picture's grid: a wide table takes two spots, a small one takes one. There is no dragging.

Colours (Clarke, 9 Dec 2026): **the floor plan uses the picture's colours; buttons, tabs and badges use the app's theme** (orange `#D24000`, black and white base). The status colours are new tokens (`PLAN_TONES`, light and dark), taken from the picture:

| Legend    | Table fill | Chairs and dot | Table text | Meaning                               |
| --------- | ---------- | -------------- | ---------- | ------------------------------------- |
| Available | `#EEF0FF`  | `#6E77AB`      | `#4F5A93`  | Free, no booking within the hold time |
| Reserved  | `#C1EAE5`  | `#0B5D5D`      | `#0B5D5D`  | Free now, booked within the hold time |
| On Dine   | `#FDE3DE`  | `#CC4914`      | `#A8380C`  | Someone is at the table               |

- Table text on Available and On Dine is a shade darker than the picture, because the picture's text is 3.8:1 against its fill and the floor for text is 4.5:1 (now 5.8:1 and 5.3:1). A test checks every pair, light and dark.
- Free chairs are grey outlines (`#8A8A8D`) on a near-white canvas (`#FCFBFC`). A table fills as many chairs as its party size; the rest stay outlines, as in the picture.
- "Needs you" (Clarke kept it) is not a fourth fill, since the picture's On Dine is already orange-red: the table keeps its On Dine colour and gets a small bell badge with a word ("Calling", "Bill"), so it is never colour alone.
- Selected area tab and the "+ Add reservation" button use the app's orange, not the picture's teal. New controls use 8 px corners (`tokens.owner.controls.radius`; that branch is not on `main` yet, so `tokens.radius.sm` until it is).

## 3. BUILD.md boxes

See BUILD.md Phase 9b: 9b.1 contract, 9b.2 settings, 9b.3 Tables page, 9b.4 reservations, Clarke's review, then 9b.5 and 9b.6 on the server.

## 4. Contract (9b.1)

- `Table` and `FloorTable` gain `area` (text, up to 30 characters) and `seats` (1 to 20). `PATCH …/tables/{tableId}` changes label, area and seats.
- `FloorTable.nextBooking`: the next booking at that table today (or the one seated now), with time, party size and status only. No name or phone on the floor.
- `FloorStatus` does not change. "Reserved" is worked out in the app from `nextBooking`, the venue's hold time and the clock.
- `Reservation`: table, start time, length, party size, name, phone (optional), note, status, seated time, deposit.
- `ReservationStatus`: `booked`, then `seated`, `cancelled` or `no_show`. Those three are final. Edits only while booked.
- `ReservationSettings` on VenueSettings: booking length (default 90 min), hold time (default 60 min), deposit rule (`off`, `per_guest`, `per_booking`, with an amount in pesewas). The server sets each booking's deposit from the rule (the server amount wins). A deposit is not taken off the bill.

| Call                                                 | Operation                | Who                    |
| ---------------------------------------------------- | ------------------------ | ---------------------- |
| `PATCH …/tables/{tableId}`                           | `ownerUpdateTable`       | owner, manager         |
| `GET …/reservations?date=2026-12-09`                 | `ownerListReservations`  | owner, manager, waiter |
| `POST …/reservations`                                | `ownerCreateReservation` | owner, manager, waiter |
| `PATCH …/reservations/{reservationId}`               | `ownerUpdateReservation` | owner, manager, waiter |
| `POST …/reservations/{reservationId}/cancel`         | `ownerCancelReservation` | owner, manager, waiter |
| `POST …/reservations/{reservationId}/no-show`        | `ownerMarkNoShow`        | owner, manager, waiter |
| `POST …/reservations/{reservationId}/seat`           | `ownerSeatReservation`   | owner, manager, waiter |
| `POST …/reservations/{reservationId}/deposit`        | `ownerRecordDeposit`     | owner, manager, waiter |
| `POST …/reservations/{reservationId}/deposit/refund` | `ownerRefundDeposit`     | owner, manager         |

Problem codes: `table_taken` (an overlapping booking), `table_busy` (someone is at the table), `not_booked`, `too_early` (no-show before 15 minutes past), `deposit_not_due`, `deposit_not_paid`.

## 5. Rules, tests first

`src/lib/reservations.ts` (shared with the server):

```ts
type ReservationStatus = 'booked' | 'seated' | 'cancelled' | 'no_show';
type ReservationMove = 'seat' | 'cancel' | 'no_show' | 'edit';

/** booked -> seated | cancelled | no_show. The other three are final. Edits only while booked. */
function canMove(status: ReservationStatus, move: ReservationMove): boolean;
/** Two bookings on one table clash if their times overlap (end = start + length). */
function overlaps(a: Slot, b: Slot): boolean;
function tableTaken(tableId: string, slot: Slot, others: readonly Reservation[]): boolean;
/** 'upcoming' | 'due' (within 15 min) | 'late' (15 min or more past: no-show allowed). */
function bookingTiming(startsAt: string, now: Date): BookingTiming;
function mealOf(startsAt: string, timeZone: string): 'breakfast' | 'lunch' | 'dinner';
/** off: 0. per_guest: amount x party size. per_booking: amount. Integer pesewas. */
function depositFor(rule: DepositRule, partySize: number): Pesewas;
```

`src/features/owner/screens/floor/` (app only):

```ts
type RoomLook = 'available' | 'reserved' | 'onDine' | 'needsYou';
function roomLook(table: FloorTable, holdMinutes: number, now: Date): RoomLook;

type TableShape = 'square' | 'wide';
function tableShape(seats: number): TableShape; // 4 or fewer: square
/** Chairs per side. Wide: along the long sides (6 = 3 + 3, 5 = 3 + 2). Square: one per side. */
function chairLayout(seats: number): { top: number; bottom: number; left: number; right: number };
/** Rows of the plan: wide tables take two spots, small ones one. */
function planRows(tables: readonly PlanTable[], columns: number): PlanTable[][];

type BookingTab = 'all' | 'reservation' | 'onDine';
function bookingCards(input: BookingCardsInput): BookingCard[];
/** Search runs in the app on the day's list, so a phone number never goes in a URL. */
function matchesSearch(card: BookingCard, search: string): boolean;
```

A table with no seat count is drawn as a 4-seat square with "Seats?" until the owner sets it.

## 6. Files

```
src/lib/reservations.ts (+ test)                 shared with the server
src/lib/api/httpOwnerReservationCalls.ts         new
src/lib/api/client.ts                            + calls
src/mocks/mockReservationCalls.ts (+ test)       new
src/features/owner/screens/tables/EditTableSheet.tsx
src/features/owner/screens/reservations/ReservationSettingsScreen.tsx (Settings > Reservations)
src/features/owner/screens/floor/
  FloorScreen.tsx            two columns, or two tabs on a phone
  roomLook.ts (+ test)
  plan/ FloorPlan, PlanTable, Chairs, Legend, chairLayout.ts (+ test), planRows.ts (+ test)
  bookings/ BookingColumn, BookingCard, DayBar, ReservationSheet, bookingCards.ts (+ test),
            reservationForm.ts (+ test), useReservations.ts
src/i18n/locales/en.owner.json   owner words only
e2e/owner-reservations.spec.ts
```

The old `FloorBand`, `FloorCard` and `FreeTile` go once the plan replaces them. `TableDetail` (the bill sheet) stays and opens when a table is tapped.

## 7. Privacy (Act 843)

A booking holds a guest's name and phone. That is personal data.

- **Mock first.** Only made-up numbers until Clarke says so.
- **Switched off on the live site** (`RESERVATIONS_ENABLED`) until Clarke registers with the Data Protection Commission.
- **No phone in a URL or a log.** Search runs in the app; the server's log scrubber drops phones. Ids are random.
- **Not on the floor.** The floor and the plan show time and party size, never name or phone.
- **Not loyalty, not marketing.** A booking does not join loyalty or a customer list.
- **Phone is optional** (name is required).
- **Who sees it:** owner, manager and waiter. Not kitchen or viewer.
- **Kept 30 days.** Common practice for booking apps is to keep guest details only as long as they are needed: for questions about a visit, disputes and no-shows. 30 days after the booking day the server wipes the name, phone and note. The booking's time, size, status and deposit stay, with no personal data, for the venue's numbers and accounts.

## 8. Clarke's answers (9 Dec 2026)

1. DPC: build the server part, keep it switched off until registration.
2. Keep guest details as standard apps do: 30 days after the booking day (section 7).
3. Colours: the picture's colours on the floor plan, the app's theme on buttons (section 2).
4. Keep "Needs you" as a fourth legend entry.
5. 90-minute bookings, Reserved from 60 minutes before: yes, and both are settings.
6. Staff add bookings only; guests booking online comes later.
7. Deposits: the owner sets them in Settings > Reservations.
8. Table positions: follow the picture's layout (automatic rows, no dragging).
