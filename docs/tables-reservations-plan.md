# Tables page and reservations: the plan

Sketch for Clarke, 8 Dec 2026. Nothing is built yet. Say yes (or change it) and the work starts with the contract PR.

## 1. What changes

- **Tables page (Floor)** gets the picture's layout: a booking list on the left, "Manage Tables" with area tabs, a legend and a floor plan on the right.
- **Tables** get an **area** (Main Dining, Terrace, Outdoor) and a **seat count**. The plan draws wide tables for 5 or more seats and square ones for 4 or fewer, with chairs around them.
- **Reservations** are new: staff add a booking for a day, time, table and party size, with the guest's name and phone. They can edit, cancel, mark a no-show, or seat it.

On a phone (under 840 px) the two columns become two tabs: "Bookings" and "Plan".

## 2. Colours

Brand.md wins over the picture's teal, as on the Register. The tints come from `STATUS_TONES`:

| Legend    | Tone      | Meaning                                      |
| --------- | --------- | -------------------------------------------- |
| Available | `success` | Free, no booking in the next hour            |
| Reserved  | `bill`    | Free now, booked within the next hour        |
| On Dine   | `info`    | Someone is at the table (seated or ordered)  |
| Needs you | `alert`   | A waiter call or a bill (not in the picture) |

Free chairs are grey outlines. Black and white base. One filled button: "+ Add reservation". New controls use 8 px corners (`tokens.owner.controls.radius`; that branch is not on `main` yet, so `tokens.radius.sm` until it is).

## 3. New BUILD.md boxes (new "Phase 9b: Tables and reservations", after Phase 9)

- [ ] 9b.1 _contract_: table area and seats, edit a table; reservations (list by day, create, edit, cancel, no-show, seat); `FloorTable.area`, `seats` and `nextBooking`.
- [ ] 9b.2 Table settings on the mock: area and seats in an Edit table sheet on Tables and QR.
- [ ] 9b.3 Tables page redesign on the mock: area tabs, legend, floor plan with chairs, the left list of seatings (All, On Dine). Today's call and bill actions stay.
- [ ] 9b.4 Reservations on the mock: Reservation tab, date bar, search, booking cards, Add/Edit sheet, seat a booking, cancel, no-show.
- [ ] **Review:** Clarke sees the Tables and Reservations screens and says yes.
- [ ] 9b.5 Server: table area and seats (migration).
- [ ] 9b.6 Server: reservations (migration, roles, delete old guest details). _Waits for the privacy answers in section 7._

## 4. Contract changes (9b.1)

**Table** (and `FloorTable`) gain:

```yaml
area:  { type: ['string', 'null'], maxLength: 30 }        # "Terrace". Null = "Main" tab.
seats: { type: ['integer', 'null'], minimum: 1, maximum: 20 }
```

`FloorTable` also gains `nextBooking: { startsAt, partySize, reservationId } | null`: the next booked reservation today. No name or phone on the floor.

`FloorStatus` does not change. "Reserved" is worked out in the app from `nextBooking` and the clock.

**New calls** (tag `owner-reservations`, owner auth):

| Call                                     | Operation                | Notes                                            |
| ---------------------------------------- | ------------------------ | ------------------------------------------------ |
| `PATCH .../tables/{tableId}`             | `ownerUpdateTable`       | label, area, seats                               |
| `GET .../reservations?date=2026-12-08`   | `ownerListReservations`  | one venue day (venue time zone)                  |
| `POST .../reservations`                  | `ownerCreateReservation` | Idempotency-Key; 409 `table_taken` on an overlap |
| `PATCH .../reservations/{reservationId}` | `ownerUpdateReservation` | only while `booked`                              |
| `POST .../reservations/{id}/cancel`      | `ownerCancelReservation` |                                                  |
| `POST .../reservations/{id}/no-show`     | `ownerMarkNoShow`        | from 15 min after the time                       |
| `POST .../reservations/{id}/seat`        | `ownerSeatReservation`   | body `{ tableId }`; the table shows On Dine      |

**Reservation**:

```yaml
Reservation:
  required: [id, startsAt, durationMinutes, partySize, name, status, createdAt]
  properties:
    id:              { type: string }
    tableId:         { type: ['string', 'null'] }     # null = not given a table yet
    startsAt:        { type: string, format: date-time }
    durationMinutes: { type: integer, minimum: 30, maximum: 360, default: 90 }
    partySize:       { type: integer, minimum: 1, maximum: 30 }
    name:            { type: string, minLength: 1, maxLength: 60 }
    phone:           { oneOf: [{ $ref: GhanaPhone }, { type: 'null' }] }
    note:            { type: ['string', 'null'], maxLength: 200 }
    status:          { $ref: ReservationStatus }       # booked | seated | cancelled | no_show
    seatedAt:        { type: ['string', 'null'], format: date-time }
    createdAt:       { type: string, format: date-time }
```

Roles: owner, manager and waiter may do everything. Kitchen and viewer get 403.

The "Dinner" label is not stored: the app reads it from the time (before 11:00 breakfast, before 16:00 lunch, then dinner). "Payment / Unpaid" on a card comes from the table's existing `paymentStatus`.

Server CI: the new operations go in `SERVER_LATER` (coverage test) and `NOT_IN_GRID` (role test) until 9b.5 and 9b.6.

## 5. Rules, tests first

`src/lib/reservations.ts` (shared with the server):

```ts
type ReservationStatus = 'booked' | 'seated' | 'cancelled' | 'no_show';
type ReservationMove = 'seat' | 'cancel' | 'no_show' | 'edit';

/** booked -> seated | cancelled | no_show. The other three are final. Edits only while booked. */
function canMove(status: ReservationStatus, move: ReservationMove): boolean;
/** Two bookings on one table clash if their times overlap (end = start + duration). */
function overlaps(a: Slot, b: Slot): boolean;
function tableTaken(tableId: string, slot: Slot, others: readonly Reservation[]): boolean;
/** 'upcoming' | 'due' (within 15 min) | 'late' (15 min or more past, no-show allowed). */
function bookingTiming(startsAt: string, now: Date): BookingTiming;
function mealOf(startsAt: string, timeZone: string): 'breakfast' | 'lunch' | 'dinner';
```

`src/features/owner/screens/floor/` (app only):

```ts
type RoomLook = 'available' | 'reserved' | 'onDine' | 'needsYou';
/** Reserved = free now and booked within HOLD_MINUTES (60). */
function roomLook(table: FloorTable, now: Date): RoomLook;

type TableShape = 'square' | 'wide';
/** 4 or fewer seats: square; 5 or more: wide. */
function tableShape(seats: number): TableShape;
/** Chairs per side. Wide: split along the long sides (6 = 3 + 3, 5 = 3 + 2). Square: one per side, up to 4. */
function chairLayout(seats: number): { top: number; bottom: number; left: number; right: number };

type BookingTab = 'all' | 'reservation' | 'onDine';
/** Left-column cards: bookings for the day plus tables in use and free ones, matched by search. */
function bookingCards(input: { tables; reservations; tab: BookingTab; search: string; now }): BookingCard[];
/** Search runs on the phone on the day's list, so a phone number never goes in a URL. */
function matchesSearch(card: BookingCard, search: string): boolean;
```

A table with no `seats` set is drawn as a 4-seat square with "Seats?" until the owner sets it.

## 6. Files

```
api/openapi.yaml                                     9b.1
src/lib/api/schema.ts                                generated
src/lib/api/httpOwnerReservationCalls.ts             new
src/lib/api/client.ts                                + calls
src/lib/reservations.ts (+ .test.ts)                 new, synced to server
src/mocks/fixtures/reservations.ts                   12 tables in 3 areas, 7 bookings today
src/mocks/mockReservationCalls.ts (+ .test.ts)       new

src/features/owner/screens/tables/EditTableSheet.tsx 9b.2
src/features/owner/screens/floor/
  FloorScreen.tsx              two columns, or two tabs on a phone
  roomLook.ts (+ test)         legend status
  plan/FloorPlan.tsx           area tabs, legend, grid
  plan/PlanTable.tsx           one table and its chairs
  plan/Chairs.tsx
  plan/chairLayout.ts (+ test)
  plan/Legend.tsx
  bookings/BookingColumn.tsx   tabs, date bar, search, list, Add button
  bookings/BookingCard.tsx
  bookings/DayBar.tsx
  bookings/bookingCards.ts (+ test)
  bookings/ReservationSheet.tsx   add and edit
  bookings/reservationForm.ts (+ test)
  bookings/useReservations.ts
src/i18n/locales/en.owner.json   owner words only (not en.json)
e2e/owner-reservations.spec.ts
```

The old `FloorBand`, `FloorCard` and `FreeTile` go once the plan replaces them. `TableDetail` (the bill sheet) stays and opens when a table is tapped.

## 7. Privacy (Act 843)

A booking holds a guest's name and phone. That is personal data.

- **Mock first.** Only made-up numbers until you say so.
- **No phone in a URL or a log.** Search runs on the phone; the server's log scrubber already drops phones. Ids are random.
- **Not on the floor.** The floor and the plan show the time and party size, never the name or phone.
- **Not loyalty, not marketing.** A booking does not join loyalty or a customer list, and is never used for marketing.
- **Phone is optional** (name is required). Less data when the guest won't give it.
- **Who sees it:** owner, manager and waiter. Not kitchen or viewer.
- **Kept for a short time** (to be decided, see question 2), then the name, phone and note are wiped. The count stays for numbers.

## 8. Questions for Clarke

1. **DPC.** Section 17 says you register with the Data Protection Commission before real phone numbers are stored. Shall the server part (9b.6) wait until then? Or build it but keep it switched off (`RESERVATIONS_ENABLED` off) on the live site until you register? _Default: build it, keep it off._
2. **How long to keep** a booking's name and phone? _Default: 30 days after the booking day, then wipe them._
3. **Picture colours or brand colours?** _Default: brand tones, as in section 2._
4. **Keep a fourth legend entry, "Needs you"** (red), for calls and bills? The picture has three. Without it a waiter call would look like any table in use. _Default: keep it._
5. **Booking length:** 90 minutes by default, and a table shows Reserved from 60 minutes before. _Default: as said; changeable per booking._
6. **Guests booking online** from the menu link: later, not now? _Default: staff add bookings only._
7. **Deposits** for bookings: none? _Default: none. No money on bookings._
8. **Table positions:** the plan puts tables in a grid in table-number order. Dragging them into the real room comes later. Okay?
