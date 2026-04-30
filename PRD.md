# Product Requirements Document (PRD)
## AURA Auction Platform

**Document Version:** 1.0  
**Last Updated:** April 25, 2026  
**Status:** Active Development  

---

## Table of Contents

1. [Product Overview](#product-overview)
2. [Objectives](#objectives)
3. [Target Users](#target-users)
4. [Key Features](#key-features)
5. [Functional Requirements](#functional-requirements)
6. [Non-Functional Requirements](#non-functional-requirements)
7. [User Flows](#user-flows)
8. [Database Design](#database-design)
9. [Real-Time Architecture](#real-time-architecture)
10. [Constraints & Assumptions](#constraints--assumptions)
11. [Edge Cases](#edge-cases)
12. [Future Scope](#future-scope)

---

## 1. Product Overview

### What is AURA Auction?

AURA Auction is a **real-time web-based auction platform** that enables users to buy and sell items through competitive bidding. The platform leverages modern real-time technologies to provide an interactive, fair, and transparent auction experience.

### Core Concept

Users (sellers) list items for auction with customizable durations. Buyers compete by placing bids in real-time. The platform ensures:
- **Transparency:** All users see the same bid information simultaneously
- **Fairness:** Bids are validated and ranked objectively
- **Immediacy:** Real-time updates eliminate polling delays
- **Control:** Sellers and buyers have clear auction lifecycle management

### Platform Characteristics

- **Web-based:** No installation required; accessible from any browser
- **Real-Time:** Live bidding updates using Supabase Realtime (< 1 second latency)
- **Authentication:** Secure login via email or Google OAuth
- **Multi-Device:** Responsive design for desktop, tablet, and mobile browsers
- **Scalable:** Built on Supabase for automatic infrastructure scaling

---

## 2. Objectives

### Primary Goals

1. **Enable Fair Auctions**
   - Implement transparent bid validation
   - Ensure highest bidder wins
   - Provide clear auction rules and timings

2. **Deliver Real-Time Experience**
   - Update all connected users instantly when bids are placed
   - Achieve < 1 second latency for bid updates
   - Eliminate the need for manual page refresh

3. **Maximize Usability**
   - Simplify auction creation (multi-step wizard)
   - Streamline bid placement (one-click bidding)
   - Provide clear auction status and countdown

4. **Build Trust & Security**
   - Secure authentication (Supabase Auth)
   - Row-level security (RLS) for data access
   - Transparent user profiles and trust scores

5. **Support Seller Flexibility**
   - Allow custom auction durations
   - Manual auction ending option
   - Pre-configured duration templates

### Success Metrics

| Metric | Target | Measurement |
|--------|--------|-------------|
| Bid Update Latency | < 1 second | Real-time monitoring |
| System Uptime | > 99.5% | Supabase SLA |
| User Engagement | > 70% daily active | Analytics |
| Auction Completion Rate | > 80% | Auction database |
| Authentication Success Rate | > 99% | Auth logs |

---

## 3. Target Users

### Seller Profile

**Who:** Individuals or small business owners looking to sell items

**Characteristics:**
- Wants to reach a wide audience
- Prefers competitive bidding over fixed pricing
- Values auction control and flexibility
- Needs transparent bid history

**Needs:**
- Easy auction creation with customizable settings
- Real-time bid notifications
- Clear auction end management
- Auction history and analytics

### Buyer Profile

**Who:** Individuals looking for deals and unique items

**Characteristics:**
- Enjoys competitive bidding experience
- Values real-time transparency
- Seeks best prices through auction competition
- Wants instant bid confirmation

**Needs:**
- Browse active auctions easily
- Place bids with confidence
- See real-time bid updates
- Track winning bids
- Watchlist functionality

### Secondary Users

- **Administrators:** Monitor platform activity, handle disputes
- **Support Team:** Assist users with questions and issues

---

## 4. Key Features

### 4.1 Authentication & Authorization

**Email Login**
- Traditional email/password registration and login
- Email verification (optional)
- Password reset functionality

**Google OAuth Integration**
- One-click Google sign-up/login
- Automatic profile creation
- Seamless user experience

**Session Management**
- Persistent sessions across page refreshes
- Automatic logout on extended inactivity
- Session token refresh

### 4.2 Auction Creation

**Multi-Step Auction Wizard**

Step 1: Item Details
- Title (max 100 characters)
- Description (max 2000 characters)
- Category (dropdown: Electronics, Art, Collectibles, etc.)
- Item Condition (new, like_new, good, fair, poor)
- Images (up to 5 images)

Step 2: Pricing
- Starting Price (minimum $0.01)
- Reserve Price (optional, minimum starting price to sell)
- Buy Now Price (optional, fixed price immediate purchase)
- Minimum Bid Increment ($1, $5, $10, custom)

Step 3: Duration
- Pre-configured options: 1h, 3h, 6h, 12h, 1d, 3d, 7d
- Custom duration (minutes/hours)
- Start time: Now or Scheduled

Step 4: Review & Confirm
- Preview auction details
- Confirm and create

**Auction Details Display**
- Item images with gallery
- Full description
- Pricing information
- Duration countdown
- Current highest bid
- Bid history
- Seller information

### 4.3 Real-Time Bidding

**Bid Placement**
- One-click or manual amount entry
- Minimum bid validation (current bid + min increment)
- Instant bid confirmation
- Real-time highest bid update

**Bid History**
- Chronological list of all bids
- Bidder name (anonymized or full)
- Bid amount and timestamp
- Status indicator (winning/outbid)

**Live Status Indicators**
- "You're in the lead!" notification
- "You've been outbid!" alert
- Real-time watchers count
- Live bidding animation

### 4.4 Auction Lifecycle

**States:**
- **Draft:** Newly created, not visible to buyers
- **Scheduled:** Set to start at future time
- **Live:** Active, accepting bids
- **Ending Soon:** Last 5 minutes (optional)
- **Ended:** No longer accepting bids
- **Sold:** Ended with reserve met
- **Cancelled:** Terminated by seller

**Auto Transitions:**
- Scheduled → Live (at start time)
- Live → Ending Soon (5 minutes before end)
- Live/Ending Soon → Ended (at end time)

### 4.5 Auction Ending

**Automatic Ending**
- Triggered at scheduled end time
- Winner determined (highest valid bid)
- Seller and winner notified

**Manual Ending (Seller)**
- Seller can end early
- Winner determined immediately
- Requires confirmation

**Anti-Snipe Protection**
- When enabled, extends auction by 2 minutes if bid received in final 2 minutes
- Prevents last-second bid sniping
- Seller configurable per auction

### 4.6 Dashboard & Browse

**Buyer Dashboard**
- Active auctions I'm bidding on
- Auctions I'm watching
- Auctions I've won
- Auction search and filters
- Category browsing

**Seller Dashboard**
- My active auctions
- Auction history
- Total sold/earnings
- Performance metrics

**Browse Page**
- Grid view of live auctions
- Category filters
- Search functionality
- Sort options (ending soon, newest, price)
- Auction details modal

---

## 5. Functional Requirements

### 5.1 Authentication Flow

**User Registration (Email)**
```
1. User enters email and password
2. System validates email format
3. System checks email availability
4. User account created in Supabase Auth
5. User profile created in profiles table
6. User redirected to home page
7. Session token stored (secure cookie)
```

**User Login (Email)**
```
1. User enters email and password
2. System authenticates against Supabase Auth
3. Session token generated
4. Token stored securely
5. User redirected to dashboard
6. User data fetched and cached
```

**Google OAuth Flow**
```
1. User clicks "Sign in with Google"
2. Redirected to Google OAuth consent screen
3. User grants permissions
4. Google redirects back with auth code
5. Backend exchanges code for ID token
6. User profile created/updated in database
7. Session established
8. User redirected to dashboard
```

**Logout**
```
1. User clicks logout
2. Session token revoked
3. Local cache cleared
4. User redirected to login page
5. Realtime subscriptions closed
```

### 5.2 Auction Creation Flow

**Create Auction Process**
```
1. Authenticated seller navigates to "Create Auction"
2. System displays Step 1: Item Details
3. Seller enters title, description, category, condition
4. Seller uploads images (validated: JPG/PNG, < 5MB each)
5. Seller advances to Step 2: Pricing
6. Seller sets starting price, reserve, buy-now (optional)
7. Seller advances to Step 3: Duration
8. Seller selects duration (preset or custom)
9. Seller advances to Step 4: Review
10. System displays auction preview
11. Seller confirms creation
12. System validates all fields
13. Auction inserted into database (status: draft)
14. Seller redirected to auction detail page
15. Seller can now publish (change status to live/scheduled)
```

**Validation Rules**
- Title: Required, 1-100 characters
- Description: Required, 1-2000 characters
- Images: At least 1 required, max 5
- Starting Price: Required, >= $0.01
- Reserve Price: Optional, >= starting price if provided
- Buy Now Price: Optional, >= (reserve or starting price)
- Min Increment: Required, >= $1
- Duration: Required

### 5.3 Bid Placement Flow

**Place Bid Process**
```
1. Buyer navigates to live auction
2. Buyer sees current highest bid and min next bid
3. Buyer enters bid amount or clicks preset amount
4. System validates bid:
   - Auction must be live
   - Buyer is authenticated
   - Buyer is not the seller
   - Bid >= (currentBid + minIncrement)
5. Supabase insert into bids table
6. Database trigger updates auctions table:
   - Updates current_bid
   - Increments bid_count
   - Updates reserve_met status
   - Triggers anti-snipe extension if applicable
7. Previous highest bidder's status changed to "outbid"
8. New bidder's status set to "winning"
9. Supabase Realtime broadcasts INSERT event
10. All subscribed clients receive new bid data
11. UI updates automatically:
    - Current bid updates
    - Bidder status changes
    - Bid history refreshes
12. Buyer sees success notification
13. Seller receives bid notification (if enabled)
```

**Bid Validation Rules**
- Auction must be in "live" or "ending_soon" status
- Bid amount must be > (currentBid + minIncrement)
- User must be authenticated
- User must not be the seller
- Bid timestamp must be before auction end time
- User account must be in good standing

### 5.4 Auction Ending Flow

**Automatic Ending (Scheduled)**
```
1. System scheduler checks auctions at end time
2. Auction status changed to "ended" or "sold"
3. Winner determined (highest bid if reserve met)
4. Notifications sent:
   - Email to seller with outcome
   - Email to winner with next steps
   - In-app notification to all bidders
5. Auction removed from live listings
6. Auction appears in history
```

**Manual Ending (Seller)**
```
1. Seller navigates to their auction
2. Seller clicks "End Auction" button
3. System displays confirmation dialog
4. Seller confirms ending
5. Auction status changed to "ended" or "sold"
6. Winner determined immediately
7. Same notifications sent as automatic ending
```

**Anti-Snipe Extension**
```
1. Bid received in final 2 minutes
2. Anti-snipe enabled on auction
3. End time extended by 2 minutes
4. Countdown timer resets
5. All users notified of extension
6. Process repeats if another late bid received
```

### 5.5 Real-Time Updates

**Supabase Realtime Subscription**
```
1. User navigates to auction detail page
2. Frontend subscribes to "bids" table
3. Filter: auction_id = current auction_id
4. Event: INSERT
5. Subscription established via WebSocket
6. New bid inserted by another user
7. Supabase broadcasts INSERT event
8. Subscription callback triggered with payload
9. Frontend updates React state:
   - New bid added to bids array
   - Previous winning bid marked outbid
   - Current bid updated in auction state
   - Bid count incremented
10. Components re-render with new data
11. User sees updated information instantly
```

**Fallback for Disconnection**
```
1. User loses internet connection
2. Subscription attempt to reconnect
3. After 30 seconds without connection
4. Poll endpoint every 5 seconds
5. When connection restored
6. Fetch latest bid data
7. Refresh UI with latest state
8. Resume realtime subscription
```

### 5.6 Logout During Auction

**Handling Logout While Auction Active**
```
1. User is viewing live auction
2. User closes browser or loses session
3. Realtime subscription automatically closes
4. Session token invalidated
5. User must log in again to resume
6. Upon re-login, user redirected to previous auction
7. User can resume bidding
```

**Session Persistence**
```
1. User logs in
2. Session token stored in secure cookie (httpOnly)
3. Token persists across page refreshes (same session)
4. Token expires after 24 hours of inactivity
5. Token refreshed on user activity
6. Logout explicitly clears token
```

---

## 6. Non-Functional Requirements

### 6.1 Performance

**Response Time**
- Page load: < 3 seconds (initial load)
- Bid placement submission: < 500ms
- Realtime bid updates: < 1 second (100ms average)
- Search/filter results: < 2 seconds
- Dashboard load: < 2 seconds

**Database Queries**
- Single record lookup: < 50ms
- List queries (100 items): < 200ms
- Aggregation queries: < 500ms
- Search queries: < 1 second

**Real-Time Delivery**
- Bid event delivery: < 500ms (95th percentile)
- Auction update broadcast: < 1 second
- Maximum acceptable latency: 3 seconds

### 6.2 Scalability

**User Capacity**
- Support minimum 1,000 concurrent users
- Support 100,000+ monthly active users
- Scale horizontally via Supabase auto-scaling

**Auction Capacity**
- Support 10,000+ live auctions simultaneously
- Support 100,000+ bids per day
- Archive historical auctions (> 90 days old)

**Database Scaling**
- Automatic scaling via Supabase
- Connection pooling for efficiency
- Read replicas for heavy queries

### 6.3 Security

**Authentication & Authorization**
- Supabase Auth for secure authentication
- OAuth 2.0 for Google integration
- JWT tokens for session management
- HTTPS/TLS for all communications

**Data Protection**
- Row-Level Security (RLS) policies enforce data access
- Users can only see/edit their own data
- Passwords hashed with bcrypt
- Sensitive data encrypted at rest (Supabase default)

**Bid Validation Security**
- Server-side validation (never trust client)
- Verify user identity before accepting bid
- Verify auction status before accepting bid
- Database constraints enforce business rules

**API Security**
- Rate limiting on authentication endpoints
- CORS policies restrict cross-origin requests
- API keys secure and never exposed

### 6.4 Reliability & Uptime

**Target Uptime:** 99.5% (43 minutes downtime per month)

**High Availability**
- Supabase managed infrastructure (99.95% SLA)
- Automatic failover
- Redundant database replicas
- Geographic distribution

**Error Handling**
- Graceful degradation if realtime fails
- Fallback to polling
- Retry logic for failed requests
- User-friendly error messages

**Monitoring & Alerting**
- Real-time performance monitoring
- Error rate tracking
- Alert on SLA violations
- Log aggregation and analysis

### 6.5 Accessibility

**WCAG 2.1 AA Compliance**
- Keyboard navigation support
- Screen reader compatible
- Color contrast ratios meet standards
- Alternative text for images
- Form labels properly associated

### 6.6 Compatibility

**Browser Support**
- Chrome (latest 2 versions)
- Firefox (latest 2 versions)
- Safari (latest 2 versions)
- Edge (latest 2 versions)

**Device Support**
- Desktop (1024px+ width)
- Tablet (768px+ width)
- Mobile (320px+ width)

**Network Support**
- Minimum internet speed: 1 Mbps
- Works on 4G/LTE networks
- Graceful degradation on slower connections

---

## 7. User Flows

### 7.1 User Registration & Login

```
START: User visits AURA Auction
  |
  ├─→ [NEW USER] → Click "Sign Up"
  |     |
  |     ├─→ Option A: Email Registration
  |     |     |
  |     |     → Enter email and password
  |     |     → Click "Create Account"
  |     |     → Email verification (optional)
  |     |     → Redirected to Dashboard
  |     |     → [END] User logged in
  |     |
  |     └─→ Option B: Google OAuth
  |           |
  |           → Click "Sign Up with Google"
  |           → Redirected to Google login
  |           → Grant permissions
  |           → Auto-created account
  |           → Redirected to Dashboard
  |           → [END] User logged in
  |
  └─→ [EXISTING USER] → Click "Sign In"
        |
        ├─→ Option A: Email Login
        |     |
        |     → Enter email and password
        |     → Click "Sign In"
        |     → Session established
        |     → Redirected to Dashboard
        |     → [END] User logged in
        |
        └─→ Option B: Google OAuth
              |
              → Click "Sign In with Google"
              → Quick redirect if already logged in Google
              → Session established
              → Redirected to Dashboard
              → [END] User logged in
```

### 7.2 Create & Publish Auction

```
START: Authenticated seller
  |
  → Navigate to "Create Auction"
  → STEP 1: Enter Item Details
  |   |
  |   → Enter title (e.g., "Vintage Rolex")
  |   → Enter description
  |   → Select category (Watches, Art, etc.)
  |   → Select condition (New, Like New, etc.)
  |   → Upload images (1-5 images)
  |   → Click "Next"
  |
  → STEP 2: Set Pricing
  |   |
  |   → Enter starting price (e.g., $100)
  |   → [Optional] Set reserve price
  |   → [Optional] Set buy-now price
  |   → Select min bid increment ($1, $5, $10, custom)
  |   → Click "Next"
  |
  → STEP 3: Configure Duration
  |   |
  |   → Select preset duration (1h, 3h, 6h, 12h, 1d, 3d, 7d)
  |   |   OR enter custom (value + minutes/hours)
  |   → Select start time: Now or Scheduled
  |   |   → If scheduled: Pick date/time
  |   → [Optional] Enable anti-snipe protection
  |   → Click "Next"
  |
  → STEP 4: Review & Confirm
  |   |
  |   → Review all details
  |   → Preview auction layout
  |   → Click "Publish Auction"
  |
  → Auction created (status: Live/Scheduled)
  → Seller redirected to auction detail page
  → [END] Auction is now accepting bids
```

### 7.3 Place a Bid

```
START: Authenticated buyer viewing live auction
  |
  → See current highest bid: $1,000
  → See minimum next bid: $1,050 (1,000 + $50 increment)
  |
  ├─→ Option A: Click preset amount
  |     |
  |     → Click "$1,050" button (min next bid)
  |     → Bid submitted
  |     → [Validate on server]
  |     → Bid inserted into database
  |     → [END] Bid accepted, now highest bidder
  |
  └─→ Option B: Enter custom amount
        |
        → Enter bid amount: $1,200
        → Click "Place Bid"
        → [Validate: $1,200 >= $1,050] ✓
        → Bid submitted
        → [Validate on server]
        → Bid inserted into database
        → Previous bidder marked as "outbid"
        → New bidder marked as "winning"
        → [REALTIME EVENT BROADCAST]
        → All users see bid update instantly
        → Countdown timer updated
        → Bid history updated
        → [END] Bid accepted, now highest bidder

[If bid invalid:]
  → Show error: "Bid must be at least $1,050"
  → User can try again
  → [END] Bid rejected
```

### 7.4 Auction Ending & Winner Notification

```
START: Auction reaching end time (auto or manual)
  |
  ├─→ [AUTOMATIC ENDING]
  |     |
  |     → System reaches scheduled end time
  |     → Auction status changed to "ended" or "sold"
  |     → Winner determined (highest bid if reserve met)
  |     |
  |     → [If reserve NOT met]
  |     |     → Status: "Ended" (no sale)
  |     |     → Seller notified (reserve not met)
  |     |     → All bidders notified
  |     |
  |     → [If reserve MET]
  |           → Status: "Sold"
  |           → Seller notified: "Congratulations! Your item sold for $X"
  |           → Winner notified: "You won! Next steps: ..."
  |           → All other bidders: "Auction ended"
  |
  └─→ [MANUAL ENDING BY SELLER]
        |
        → Seller clicks "End Auction" button
        → Confirmation dialog: "End this auction now?"
        → Seller confirms
        → Auction status changed immediately
        → Same notifications sent
        → Winner determined and notified

[Post-Auction Actions]
  → Seller arranges payment/shipping
  → Buyer receives item
  → Both leave feedback (future feature)
  → [END] Transaction complete
```

---

## 8. Database Design

### 8.1 Core Tables

#### **users** (via Supabase Auth)
```
id (UUID) - Primary key
email (VARCHAR) - Unique user identifier
password_hash (VARCHAR) - Hashed password (Supabase managed)
created_at (TIMESTAMP) - Account creation time
updated_at (TIMESTAMP) - Last update time
```

#### **profiles**
```
id (UUID) - Primary key, FK to users.id
email (VARCHAR) - User email (for display)
name (VARCHAR) - Display name
avatar (URL) - Profile picture
role (ENUM) - buyer, seller, admin
verification_status (ENUM) - verified, pending, unverified
trust_score (INTEGER) - 0-100, user reputation
mfa_enabled (BOOLEAN) - Two-factor auth status
created_at (TIMESTAMP)
updated_at (TIMESTAMP)

Indexes:
- PRIMARY KEY (id)
- FOREIGN KEY (id) → users.id ON DELETE CASCADE
```

#### **auctions**
```
id (UUID) - Primary key
title (VARCHAR 100) - Auction title
description (TEXT) - Item description
category (VARCHAR) - Item category
condition (ENUM) - new, like_new, good, fair, poor
images (TEXT[]) - Array of image URLs
starting_price (DECIMAL) - Initial price
current_bid (DECIMAL) - Highest current bid
reserve_price (DECIMAL) - Minimum acceptable bid
buy_now_price (DECIMAL) - Immediate purchase price
min_increment (DECIMAL) - Minimum bid step
seller_id (UUID) - FK to profiles.id
seller_name (VARCHAR) - Seller display name
start_time (TIMESTAMP) - Auction start
end_time (TIMESTAMP) - Auction end
status (ENUM) - draft, scheduled, live, ending_soon, ended, sold, cancelled
bid_count (INTEGER) - Number of bids received
winner_id (UUID) - FK to profiles.id (null if no winner)
winner_name (VARCHAR) - Winner display name
enable_anti_snipe (BOOLEAN) - Anti-snipe protection enabled
reserve_met (BOOLEAN) - Reserve price achieved
is_live_stream (BOOLEAN) - Live streaming enabled
created_at (TIMESTAMP)
updated_at (TIMESTAMP)

Indexes:
- PRIMARY KEY (id)
- FOREIGN KEY (seller_id) → profiles.id
- FOREIGN KEY (winner_id) → profiles.id
- INDEX (status) - For filtering live auctions
- INDEX (end_time) - For scheduled endings
- INDEX (seller_id) - For user's auctions
- INDEX (category) - For browsing by category
```

#### **bids**
```
id (UUID) - Primary key
auction_id (UUID) - FK to auctions.id
bidder_id (UUID) - FK to profiles.id
bidder_name (VARCHAR) - Bidder display name
amount (DECIMAL) - Bid amount
status (ENUM) - winning, outbid, cancelled
created_at (TIMESTAMP) - Bid timestamp

Indexes:
- PRIMARY KEY (id)
- FOREIGN KEY (auction_id) → auctions.id ON DELETE CASCADE
- FOREIGN KEY (bidder_id) → profiles.id ON DELETE CASCADE
- INDEX (auction_id, amount DESC) - For getting highest bid
- INDEX (bidder_id) - For user's bid history
- INDEX (auction_id) - For subscription filtering
```

#### **watchlist**
```
id (UUID) - Primary key
user_id (UUID) - FK to profiles.id
auction_id (UUID) - FK to auctions.id
created_at (TIMESTAMP)

Indexes:
- PRIMARY KEY (id)
- FOREIGN KEY (user_id) → profiles.id ON DELETE CASCADE
- FOREIGN KEY (auction_id) → auctions.id ON DELETE CASCADE
- UNIQUE (user_id, auction_id) - Prevent duplicates
```

#### **chat_messages** (for live auctions)
```
id (UUID) - Primary key
auction_id (UUID) - FK to auctions.id
user_id (UUID) - FK to profiles.id
user_name (VARCHAR) - Display name
message (TEXT) - Message content
created_at (TIMESTAMP)

Indexes:
- PRIMARY KEY (id)
- FOREIGN KEY (auction_id) → auctions.id ON DELETE CASCADE
- FOREIGN KEY (user_id) → profiles.id ON DELETE CASCADE
- INDEX (auction_id, created_at) - For chat retrieval
```

### 8.2 Row-Level Security (RLS) Policies

#### **profiles**
```
SELECT: All users can view profiles (public)
INSERT: Users can create own profile
UPDATE: Users can update own profile only
DELETE: Users can delete own profile only
```

#### **auctions**
```
SELECT: All users can view all auctions (public marketplace)
INSERT: Authenticated users can create auctions
UPDATE: Sellers can update own auction only
DELETE: Sellers can delete own ended auctions only
```

#### **bids**
```
SELECT: All users can view all bids (public)
INSERT: Authenticated users can create bids (validated in trigger)
UPDATE: Not allowed (bids are immutable)
DELETE: Not allowed (bids are immutable)
```

#### **watchlist**
```
SELECT: Users can view own watchlist only
INSERT: Users can add to own watchlist only
UPDATE: Not allowed
DELETE: Users can remove from own watchlist only
```

### 8.3 Database Triggers & Functions

#### **place_bid() Function**
```sql
Purpose: Validate and place a bid atomically

Inputs:
  - auction_id (UUID)
  - amount (DECIMAL)
  - bidder_id (UUID)

Validation:
  - Auction exists
  - Auction status is 'live' or 'ending_soon'
  - Bidder is not seller
  - Amount >= (current_bid + min_increment)
  - Amount > 0
  - Bidder account is verified

Actions:
  - Mark previous winning bid as 'outbid'
  - Insert new bid record
  - Update auction: current_bid, bid_count
  - Check reserve_met status
  - If anti-snipe enabled and bid in last 2 min:
    - Extend end_time by 2 minutes
  - Update auction status to 'ending_soon' if < 5 min left

Returns: { success: bool, error?: string }
```

#### **update_auction_status() Trigger**
```sql
Purpose: Automatically transition auction statuses

Triggers on:
  - Current time reaching auction.start_time
  - Current time reaching auction.end_time
  - Manual status change by seller

Actions:
  - Scheduled → Live (at start_time)
  - Live → Ending Soon (5 min before end_time)
  - Live/Ending Soon → Ended/Sold (at end_time)
  - Determine winner (highest bid if reserve met)
  - Send notifications
```

---

## 9. Real-Time Architecture

### 9.1 Real-Time Bidding Flow

```
┌─────────────────────────────────────────────────────────────┐
│ Architecture: Supabase Realtime for Instant Bid Updates     │
└─────────────────────────────────────────────────────────────┘

[Client Side - Browser A]
1. User places bid: $2,000
2. Frontend validates (amount >= min_next_bid)
3. API call: POST /api/bids { auctionId, amount }
4. Backend processes bid

                          ↓
        [Backend - Supabase Database]
5. Supabase insert into bids table
6. Database trigger executes place_bid()
7. Validates bid server-side
8. Marks previous winning bid as 'outbid'
9. Updates auctions table: current_bid = $2,000
10. Supabase WAL detects INSERT event
11. Supabase Realtime publishes event

                          ↓
        [Real-Time Broadcasting via WebSocket]
12. Event broadcast to all subscribed clients
13. Event payload includes:
    - New bid: { id, auctionId, amount, bidderName, timestamp }
    - Updated auction: { currentBid, bidCount, ... }

                          ↓
[Client Side - Browser B (watching same auction)]
14. Subscription callback triggered
15. Payload received with new bid data
16. Frontend updates React state:
    - Add new bid to bids array
    - Update auction.current_bid = $2,000
    - Mark previous winning bid as 'outbid'
17. Components re-render
18. UI updated instantly:
    - Current bid: $2,000
    - Bid history shows new bid
    - User status: "You've been outbid!"
    - Countdown timer continues

[Total latency: ~100-300ms]
[User experience: Instant update with no refresh]
```

### 9.2 Supabase Realtime Subscription

```typescript
// Frontend subscription code (simplified)

const subscribeToAuctionBids = (auctionId) => {
  // Create realtime channel
  const channel = supabase
    .channel(`bids:${auctionId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'bids',
        filter: `auction_id=eq.${auctionId}`
      },
      (payload) => {
        // New bid received
        const newBid = payload.new;
        
        // Update local state
        setBids(prev => [newBid, ...prev]);
        updateAuctionCurrentBid(newBid.amount);
        
        // Mark previous winner as outbid
        markPreviousWinnerAsOutbid(auctionId);
      }
    )
    .subscribe();

  // Cleanup on unmount
  return () => {
    channel.unsubscribe();
  };
};
```

### 9.3 Multi-User Synchronization

```
Scenario: 3 users viewing same auction simultaneously

[User A]              [User B]              [User C]
Places bid            Watching            Watching
  ↓                     ↓                    ↓
Database: INSERT bid   Realtime sub       Realtime sub
  ↓                     ↓                    ↓
Event broadcast ←——————→ Event broadcast ←——————→
  ↓                     ↓                    ↓
All see same          All see same        All see same
updated state         updated state       updated state

Result: Perfect synchronization across all users
        No manual refresh needed
        Single source of truth (database)
```

### 9.4 Realtime Reliability

**Connection Management**
- WebSocket connection with automatic reconnection
- Exponential backoff on connection failures
- Fallback to polling if WebSocket unavailable

**Failure Scenarios**
```
Scenario: Network disconnection during auction

1. User loses internet connection
2. WebSocket connection drops
3. Frontend detects disconnection
4. Attempts automatic reconnection (every 5 seconds)
5. While disconnected:
   - User cannot place bids
   - UI shows "Reconnecting..." indicator
   - Cache shows last known state

6. User regains connection
7. WebSocket reconnects
8. Frontend fetches latest auction data
9. UI updates with live data
10. User can resume bidding
```

**Edge Case: Late Bid During Disconnect**
```
1. User online, viewing auction
2. Another user places bid (User A)
3. First user loses connection before bid arrives
4. Bid update queued in Supabase
5. First user reconnects
6. Frontend fetches latest state
7. User sees bid from User A
8. No data loss or inconsistency
```

---

## 10. Constraints & Assumptions

### 10.1 Technical Constraints

**Internet Dependency**
- Platform requires active internet connection
- Real-time features not available offline
- Minimum 1 Mbps connection recommended
- Works on modern browsers (Chrome, Firefox, Safari, Edge)

**Supabase Limitations**
- Rate limiting: 100 requests per second per user
- Database connection pool limits
- Maximum payload size: 10MB
- Realtime subscription limits: 1,000 per database
- File storage: 50GB free tier limit

**Browser Support**
- Must support WebSocket API
- Must support ES6+ JavaScript
- Cookies must be enabled for sessions

### 10.2 Business Constraints

**Auction Limits**
- Minimum starting price: $0.01
- Maximum starting price: $1,000,000
- Minimum duration: 1 minute
- Maximum duration: 90 days
- Maximum auctions per seller: 100 concurrent (per user tier)
- Maximum bids per auction: 10,000

**Geographic Constraints**
- Supabase availability zones: Limited
- Payment processing: Country restrictions (future)
- Legal compliance: Varies by region

**User Constraints**
- Minimum account age for selling: 3 days
- Minimum trust score for selling: 40/100
- Email verification required for certain actions
- MFA recommended for high-value auctions

### 10.3 Assumptions

**User Behavior**
- Assumption: Users have basic internet literacy
- Assumption: Users trust platform with payment info (future)
- Assumption: Users will not abuse auction system
- Assumption: Users will follow community guidelines

**Technical Infrastructure**
- Assumption: Supabase maintains 99.5%+ uptime
- Assumption: DNS resolves correctly globally
- Assumption: HTTPS/TLS encryption is sufficient for data transit
- Assumption: User browsers support modern web standards

**Market Assumptions**
- Assumption: There is demand for online auctions
- Assumption: Sellers will use platform to list items
- Assumption: Buyers will bid competitively
- Assumption: Users prefer real-time over traditional auctions

---

## 11. Edge Cases

### 11.1 Bid Validation Edge Cases

**Simultaneous Bids**
```
Scenario: 2 users place bids at exact same millisecond

Timeline:
  T=0.000: User A places $1,500
  T=0.001: User B places $1,600 (slightly after User A)

Result:
  - Both bids processed by database
  - Timestamp comparison determines order
  - User B's bid is higher → User B wins
  - User A marked as outbid
  - All users notified instantly
  - No conflict or data corruption
```

**Invalid Bid Amounts**
```
Scenarios:
  1. User enters negative amount: $-100
     → Rejected by validation (amount > 0)
  
  2. User enters decimal: $1,000.999
     → Database rounds to 2 decimals: $1,000.99
  
  3. User enters amount below minimum
     → Current: $1,000, Min increment: $50
     → User tries: $1,020
     → Rejected (1,020 < 1,050)
     → Error message: "Minimum bid must be $1,050"
  
  4. User is seller trying to bid on own auction
     → Rejected by validation
     → Error message: "You cannot bid on your own auction"
```

### 11.2 Auction Ending Edge Cases

**Auction Ending with No Bids**
```
Scenario: Auction ends with zero bids

Timeline:
  - Auction created with reserve price: $100
  - Duration: 1 hour
  - No bids received during entire duration

End time reached:
  - status = "ended" (not "sold")
  - winner_id = null
  - reserve_met = false
  - Seller notified: "Auction ended. No bids received."
  - Item not sold, seller can relist
```

**Last-Second Bid with Anti-Snipe**
```
Scenario: Bid placed with 30 seconds remaining (anti-snipe enabled)

Timeline:
  - End time: 1:00 PM
  - Current time: 12:59:30 PM (30 seconds left)
  - User places bid

Actions:
  1. Bid is within final 2 minutes
  2. Anti-snipe activates
  3. End time extended to 1:02:00 PM
  4. All users notified: "Auction extended by 2 minutes"
  5. Countdown resets to 2 minutes
  6. Process repeats if another late bid received
```

**Auction Ending During Server Restart**
```
Scenario: Server restarts exactly at auction end time

Timeline:
  - Auction scheduled to end: 1:00:00 PM
  - Server restart begins: 12:59:50 PM
  - Server offline: 1:00:00 PM - 1:00:30 PM

Result:
  - End time scheduled trigger missed
  - On server restart:
    - System checks for unfinalized auctions
    - Finds auction past end_time
    - Runs end logic retroactively
    - Winner determined
    - Notifications sent (delayed but complete)
  - No data loss or inconsistency
```

### 11.3 User Session Edge Cases

**Logout During Active Bid Placement**
```
Scenario: User places bid then loses connection

Timeline:
  1. User clicks "Place Bid" ($5,000)
  2. Request sent to server
  3. User closes browser
  4. Session invalidated
  5. API processes bid

Result (Option A): Bid already processed
  - Bid confirmed in database
  - User receives confirmation email
  - Upon re-login, user sees winning bid

Result (Option B): Bid not yet processed
  - API rejects due to invalid session
  - Bid not placed
  - User can retry after login
```

**Session Timeout During Auction**
```
Scenario: User away from computer for extended time

Timeline:
  - User logged in and viewing auction
  - User inactive for 24+ hours
  - Session token expires

Result:
  - User attempts to place bid
  - API rejects (invalid/expired session)
  - User redirected to login
  - Upon login, redirected back to same auction
  - User can resume bidding
```

**Multiple Tab/Window Session**
```
Scenario: User opens auction in 2 browser tabs

Timeline:
  - Tab A: Viewing auction, realtime subscription active
  - Tab B: Opens same auction, subscribes
  - Another user places bid

Result:
  - Both tabs receive realtime event
  - Both tabs update UI
  - User sees bid updated in both tabs
  - No conflict or duplication
  - If user bids from Tab A:
    - Tab B also shows updated bid
    - No session conflicts
```

### 11.4 Network & Connectivity Edge Cases

**Slow Network Connection**
```
Scenario: User on slow 2G connection

Timeline:
  - Auction detail page loads (10+ seconds)
  - Realtime subscription takes 5 seconds to establish
  - Other user places bid

Result:
  - Bid event waits in browser buffer
  - Subscription finally connects
  - Queued event delivered
  - UI updates
  - Slight delay but complete delivery
```

**Network Dropout During Bid Submission**
```
Scenario: Connection drops mid-bid

Timeline:
  1. User clicks "Place Bid"
  2. Request begins transmission
  3. Network drops after 1 second
  4. User has no response

Result:
  - User sees "Connection error. Retry?" message
  - User can click "Retry"
  - Bid logic re-executes
  - If bid already placed on first attempt:
    - Database rejects duplicate
    - User sees error (no duplicate)
  - If bid not placed:
    - Bid processes on retry
    - Success message displayed
```

**Extreme Latency (3+ seconds)**
```
Scenario: User on very high-latency connection

Timeline:
  - Bid placed at T=0
  - Network latency: 5 seconds each way
  - Another user places bid at T=2

Result:
  - First user's bid doesn't arrive until T=5
  - Second user's bid arrives at T=7
  - Database correctly orders:
    1. First user's bid (processed at T=5)
    2. Second user's bid (processed at T=7)
  - Correct winner determined by arrival order
  - No amount-based ordering conflicts
```

### 11.5 Data Consistency Edge Cases

**Bid History Showing Outbid Status**
```
Scenario: User places $1,000 bid, then outbid by $1,100

Bid History Display:
  1. $1,000 (Your bid) → Status: "Outbid" (after $1,100 placed)
  2. $1,100 (Other user) → Status: "Winning"

Reality:
  - Both users see same bid history
  - Statuses update in real-time
  - First user notified: "You've been outbid!"
  - No inconsistencies
```

**Viewing Auction While It Ends**
```
Scenario: Auction ends while user viewing

Timeline:
  1. User viewing auction (live, 5 minutes remaining)
  2. Countdown reaches 0:00:00
  3. Auction automatically ends
  4. Winner determined by database
  5. All subscribers notified

Result:
  1. UI countdown reaches 0
  2. Realtime event: Auction ended
  3. UI updates: "Auction has ended"
  4. If user won: "Congratulations! You won!"
  5. If user bid but lost: "Auction ended"
  6. Bid button disabled
  7. No stale data displayed
```

---

## 12. Future Scope

### 12.1 Phase 2: Enhanced Features

**User Profiles & Reputation**
- Detailed seller profiles with statistics
- Trust score calculation algorithm
- Seller verification badges
- Review and rating system
- Seller feedback history

**Advanced Search & Filtering**
- Full-text search on title and description
- Price range filtering
- Category filtering with subcategories
- Condition filtering
- Ending time filtering ("Ending in X hours")
- Seller reputation filtering
- Saved searches

**User Notifications**
- Email notifications on bid activity
- In-app notification center
- Browser push notifications
- SMS notifications (premium)
- Customizable notification preferences

**Watchlist & Alerts**
- Save auctions to watchlist
- Price drop alerts
- Auction ending soon alerts
- New auction in category alerts
- Similar item alerts

### 12.2 Phase 3: Payment & Transactions

**Payment Integration**
- Stripe payment processing
- Multiple payment methods (credit card, PayPal, etc.)
- Secure payment handling
- Payment confirmation flow
- Invoice generation

**Seller Payout System**
- Direct deposit to seller bank account
- Payout dashboard
- Transaction history
- Fees transparency
- Tax reporting (1099 for US sellers)

**Buyer Protection Program**
- Item not received guarantee
- Item not as described policy
- Dispute resolution system
- Refund processing
- Buyer insurance (future)

### 12.3 Phase 4: Advanced Auction Features

**Reserve Price Automation**
- Auto-decline if reserve not met
- Notify seller automatically
- Option to relist at lower reserve

**Proxy Bidding**
- Set maximum bid amount
- System bids on behalf of user
- Automatic bid increment
- Proxy bid history

**Scheduled Auctions**
- Launch auctions at specific times
- Bulk auction scheduling
- Calendar view of upcoming auctions
- Pre-launch bidder notifications

**Live Streaming**
- Real-time video of item during auction
- Chat during live auction
- Video clip replays
- Integration with streaming platforms

### 12.4 Phase 5: Advanced Safety & Fraud Detection

**Fraud Detection System**
- AI-powered suspicious bid patterns
- Account activity analysis
- Anomaly detection
- Automated flagging of suspicious behavior
- Manual review queue

**Anti-Shill Bidding**
- Detect bids from same household
- Analyze bidding patterns across auctions
- Flag suspicious bidding behavior
- Prevent seller from bidding on own auction

**Dispute Resolution**
- In-app dispute filing
- Evidence upload system
- Arbitration process
- Appeal mechanism
- Resolution tracking

### 12.5 Phase 6: Seller Tools

**Seller Dashboard Pro**
- Advanced auction analytics
- Performance metrics (conversion rate, etc.)
- Competitor analysis
- Pricing recommendations
- Inventory management

**Auction Templates**
- Pre-configured auction settings
- Quick listing from template
- Bulk upload (CSV)
- Scheduled daily listings
- Recurring auctions

**Shipping Integration**
- USPS/UPS/FedEx integration
- Automatic shipping labels
- Carrier rate comparison
- Tracking number integration

### 12.6 Phase 7: Mobile App

**Native Mobile Application**
- iOS app (Apple App Store)
- Android app (Google Play)
- Offline browsing capability
- Push notifications
- Mobile payment processing
- One-touch bidding
- Photo capture for listings

### 12.7 Phase 8: Internationalization

**Multi-Language Support**
- UI translation (15+ languages)
- Currency support (multiple currencies)
- Regional pricing rules
- Localized payment methods

**International Shipping**
- Calculate international shipping
- Customs declaration assistance
- Duty/tax estimation
- International carrier integration

**Regional Compliance**
- GDPR compliance (EU)
- Regional tax collection
- Payment processing per region
- Currency localization

### 12.8 Long-Term Vision

**AI-Powered Features**
- Automatic item categorization
- Price prediction
- Personalized recommendations
- Intelligent bidding suggestions
- Fraud detection

**Social Features**
- Follow sellers and categories
- Auction sharing on social media
- User profiles and followers
- Comments and discussions
- Featured auctions

**Enterprise Features**
- Business seller portal
- Multi-user account management
- Custom branding
- White-label auction option
- API access for integrations

---

## Appendices

### Appendix A: Glossary

- **Auction:** Competitive selling process where price increases through bids
- **Bid:** Offer to purchase at specific price
- **Bidder:** User placing bids
- **Current Bid:** Highest bid amount currently received
- **Reserve Price:** Minimum acceptable bid (not always visible to bidders)
- **Anti-Snipe:** Feature preventing last-second bid wins
- **Realtime:** Instant information delivery without manual refresh
- **RLS:** Row-Level Security - database security policy
- **Supabase:** Backend-as-a-Service platform (Auth, DB, Realtime)

### Appendix B: Related Documentation

- Database Schema (detailed)
- API Specification
- UI/UX Design System
- Testing Plan
- Deployment Guide
- Security Policy
- Terms of Service
- Privacy Policy

### Appendix C: Success Criteria

**Feature Launch Success**
- ✅ All 12 sections of PRD implemented
- ✅ All functional requirements met
- ✅ All non-functional requirements met
- ✅ User testing completed
- ✅ Performance targets met
- ✅ Security audit passed
- ✅ Load testing successful

---

**Document Sign-off**

| Role | Name | Date | Signature |
|------|------|------|-----------|
| Product Manager | [TBD] | 2026-04-25 | [TBD] |
| Engineering Lead | [TBD] | 2026-04-25 | [TBD] |
| Designer | [TBD] | 2026-04-25 | [TBD] |

---

**Version History**

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-04-25 | [TBD] | Initial PRD creation |

---

**End of Document**
