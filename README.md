# Bookshelf | Personal Reading List

A personal reading tracker for discovering books, organising a personal library, tracking reading progress, and exploring reading habits over time.

**Project status:** In development. Phase 4 completed.

Implemented so far: the Angular and SCSS foundation, local variable fonts, persistent system/light/dark theme selection, an editorial landing page, and responsive public and application layouts. The guest library includes all 45 sample books, reading-status shelves, custom collections, book details, local search, sorting and filtering. Guests can change reading statuses, organise collection memberships and remove books. Changes are restored on refresh within the browser tab’s session. Find books searches the Open Library catalog separately from local library search. Account creation is not available yet.

## Guest library

Open `/guest` to explore the demonstration library without an account. The overview prioritises current reads and shows short shelf and collection previews; each shelf has its own URL and complete book grid. Book details include the available metadata, seeded ratings, notes and reading information.

Each book has one reading status and can belong to several custom collections. The rationale for this model is recorded under Product & Architecture Decisions below.

The seed preserves the provided historical dates, ratings and notes. Progress for the four currently reading books is explicitly identified demonstration data. Progress, ratings and notes cannot be edited yet. Completion dates and existing reading information are preserved when statuses change; a first completion records today’s calendar date. A complete rereading history is deferred.

Guest data uses versioned `sessionStorage`, not account persistence or cross-device storage. Malformed sessions recover to the sample library with an explanation. When storage is blocked or full, operations remain available in memory with a warning that changes may be lost on refresh.

Local search matches titles, authors and notes. Genre, author and rating filters combine with AND logic. Sorting supports title, author, date added, date finished and rating in either direction; missing values stay last. Collection names are limited to 60 characters and must be unique, ignoring case and repeated whitespace.

## Find books

Open `/guest/search` to search Open Library by title, author or ISBN. Submit a query, browse the result list and load more results without losing earlier books. Submitted queries are reflected in the URL for direct links, refresh and Back/Forward navigation.

Choose a reading status (Want to Read by default) and add a book inline. Confirmed duplicates link to the existing library entry; possible title/author matches require an explicit Add anyway decision. Adding directly to Read does not invent a completion date. Saved normalized metadata remains available after refresh within the guest session, including source links in book details.

Work results may lack edition metadata. Only a selected ISBN result requires a matching-edition lookup before addition, with pending/error feedback for that book. Search results render independently of edition enrichment. Open Library latency and availability vary; no backend credentials are required.

## Running locally

Use Node 22.22.3 (`nvm use`) and the pinned pnpm 10.34.9.

```bash
pnpm install --frozen-lockfile
pnpm start
pnpm check
```

No backend credentials are needed for the guest library. Deployment requires an SPA fallback to `index.html` for direct shelf, collection and book URLs. The canonical sample JSON is bundled by Angular; the CSV is used only to generate the reading seed, not fetched at runtime.

## About the project

Bookshelf is a full-stack web application for readers who want to keep their books, reading lists, notes, and reading history in one place.

The idea is to create a comfortable, accessible space for managing a personal library without the distractions of social feeds and unnecessary interactions.

The project combines several areas of software engineering that I am particularly interested in: frontend architecture, UI engineering, accessibility, backend integration, relational data modelling, and data visualisation.

It is based on a Frontend Mentor Product Challenge, with independently developed interface designs, application architecture, and implementation decisions.

## Planned functionality

### Personal library

- Book search by title, author, or ISBN
- Integration with the Open Library API
- Default and custom bookshelves
- Book details, personal ratings, and reading notes
- Library filtering, sorting, and search
- Duplicate detection and handling of incomplete book metadata

### Reading experience

- Reading progress tracking
- Annual reading goals
- Reading history
- Reading statistics and insights
- Year-in-review experience

### User experience

- User registration and authentication
- Persistent personal library across sessions and devices
- Guest mode with a pre-populated demonstration library
- Responsive layouts
- Light and dark themes
- Accessible and keyboard-friendly interactions
- Meaningful loading, empty, and error states

## Technology stack

The planned technology stack for the project:

| Area | Technology |
| --- | --- |
| Frontend | Angular 22 |
| Language | TypeScript |
| Reactivity | Angular Signals, RxJS |
| Styling | SCSS, CSS Custom Properties |
| CSS architecture | ITCSS, BEM |
| Database | PostgreSQL |
| Backend platform | Supabase |
| Authentication | Supabase Auth |
| External API | Open Library API |
| Unit testing | Vitest |
| End-to-end testing | Playwright |
| Package manager | pnpm |
| Version control | Git, GitHub |
| Deployment | Netlify, Supabase |

## Product & Architecture Decisions

### Separating reading status from custom collections

The original challenge specification requires each book to belong to exactly one shelf. I decided to separate reading status from custom collections because they serve different purposes.

A reading status represents where a book is in the reader’s journey: Want to Read, Currently Reading or Read. These states are mutually exclusive. Custom collections let readers organise books according to their interests, preferences or personal context. A book can be finished, marked as a favorite and included in a thematic collection at the same time. Treating these as one concept would force readers to choose between preserving their reading status and organising their books, or create duplicate entries to represent both.

The provided Goodreads sample data reflects this distinction. Ten records, including The Great Gatsby and Dune, have `read` in `Exclusive Shelf` and `favorites` in `Bookshelves`. These assignments describe different aspects of the same book.

The resulting model allows each library entry to have:

- Exactly one reading status.
- Zero or more custom collection memberships.

Changing a book’s reading status does not affect its collection memberships. Removing it from a collection does not change its status or remove it from the library. Deleting a collection leaves its books intact; removing a library entry clears its membership references. Persistence validates these relationships rather than storing separate copies of a book in each collection.

This introduces a slightly more complex data model, additional membership controls and reference-integrity checks. It provides greater flexibility, avoids duplicating library entries and keeps reading progress independent of how readers organise their collections. Future reading statistics must use reading information rather than collection membership, so adding a finished book to Favorites cannot count it as another completed book. Collection counts may overlap and cannot be added together to calculate the library total.

It is a deliberate departure from the original specification, intended to better support real reading and library management workflows.

### Shared loading feedback

Real asynchronous waits use a shared inline-SVG BookLoader with CSS page turns, existing semantic theme tokens and a static reduced-motion presentation. Search, pagination and edition lookup retain feature-owned request state; lazy routes preserve mounted content while downloading. Synchronous guest-library operations receive no artificial waits. Local indicators stop moving after a short cycle while retaining their pending label, avoiding prolonged animation alongside usable content. A minimal pre-Angular fallback shares the illustration styles; this keeps startup feedback independent of Angular at the cost of maintaining a static copy of the SVG.

## Technology decisions

### Angular and TypeScript

Angular provides a structured foundation for an application with multiple feature areas, asynchronous data flows, authenticated routes, and reusable UI components.

TypeScript is used to maintain clear data contracts between application layers, external API responses, and database models.

### Catalog work identity and edition metadata

Bookshelf tracks a reader's journey rather than an edition inventory. Confirmed duplicate checks use work IDs, edition IDs or checksum-valid equivalent ISBNs. A matching title and author suggests a possible duplicate and requires an explicit decision; it does not silently merge entries. This avoids false certainty when the original sample books have no catalog IDs, at the cost of occasional reader confirmation.

Open Library work results aggregate many editions. The integration keeps first publication separate and leaves exact pages, publisher and ISBN unknown unless they come from one verified edition. A selected ISBN result resolves its matching edition on demand, avoiding a detail request for every result and avoiding fictitious metadata assembled from unrelated editions. Saved normalized snapshots keep a library usable without another metadata request, while accepting that saved metadata does not automatically track catalog changes.

### Catalog request lifecycle

Catalog search uses explicit submission rather than input-driven requests. This lets readers finish short titles or ISBNs, keeps feedback predictable and reduces provider traffic, with the trade-off of requiring a submit action. Search, pagination, selected ISBN lookup and manual retry share at least one second between request starts, with at most two requests in flight. A slow lookup does not serialize every later request behind its response. A 50-entry cache expires after five minutes; obsolete requests are cancelled, and errors are not cached or automatically retried. This budget applies within one browser client, not across all tabs or devices. Edition requests cache validated metadata independent of any caller; each subscriber merges it with its own book snapshot after request sharing.

### Signals and RxJS

Angular Signals hold reactive application and view state. The catalog feature uses RxJS for request cancellation, shared requests, rate limiting and pagination coordination.

### SCSS and CSS architecture

The four static Lucide drawings use a shared native SVG sprite. This preserves their appearance and inherited colors while avoiding the full icon catalog in development browser payloads. Attribution is retained in [the icon license](public/icons.LICENSE.txt).

The styling system is built around SCSS, CSS custom properties, ITCSS principles, and BEM naming conventions.

This approach allows me to maintain explicit control over component styling, design tokens, responsive behaviour, accessibility, and theme support without relying on a utility-first CSS framework.

### PostgreSQL and Supabase

Supabase provides the infrastructure for authentication and persistent application data, while PostgreSQL makes it possible to work with relational data models, constraints, relationships, migrations, and database queries.

This is also an opportunity to deepen my practical experience with SQL, database design, data integrity, and access control.

### Open Library API

Guest mode starts with a curated sample catalogue. Find books retrieves additional metadata from Open Library.

Working with real book data introduces practical engineering challenges, including inconsistent metadata, missing covers, multiple editions, different ISBN formats, duplicate records, and incomplete descriptions.

A dedicated runtime-validation and normalization boundary handles these inconsistencies before the data reaches the UI. Only validated normalized responses enter the bounded cache; edition cache keys include the selected work so its relationship remains verified.

## Architecture

The application follows a feature-oriented approach with clear responsibilities between presentation, application logic, domain models, and data access.

The main feature areas are:

- Authentication
- Library
- Books
- Shelves
- Book discovery
- Reading progress
- Reading goals
- Reading statistics
- User preferences

Guest and authenticated experiences are intended to share the same application features and domain models, with separate data persistence implementations behind common repository interfaces.

The architectural structure will evolve as the application grows.

## UI engineering and accessibility

Accessibility, semantic HTML, responsive behaviour, and maintainable component architecture are treated as part of the development process from the beginning.

Particular attention will be given to:

- Semantic document structure
- Keyboard navigation and focus management
- Accessible forms and validation
- Screen reader support
- Colour contrast and non-colour status indicators
- Reduced motion preferences
- Responsive layouts and flexible typography
- Accessible data visualisation
- Consistent interactive states

The accessibility target is WCAG 2.2 AA.

## Data and reading analytics

The statistics feature is intended to explore reading habits through meaningful metrics rather than simply displaying book counts.

Planned areas of analysis include:

- Books completed over time
- Reading frequency and pace
- Total pages read
- Genre distribution
- Rating patterns
- Annual goal progress
- Changes in reading habits over time

This part of the project also provides an opportunity to work with SQL aggregations, historical data, metric definitions, and accessible data visualisation.

## Testing and quality

The testing strategy will include:

- Unit tests for business logic and data transformations
- Tests for reusable components and application services
- End-to-end tests for essential user flows
- Accessibility checks
- Responsive layout verification
- Performance audits

Particular attention will be given to API failures, incomplete book metadata, progress calculations, duplicate records, and data persistence.

## Development goals

Alongside building a functional product, I am using this project to develop and strengthen my experience in:

- Modern Angular architecture and reactive state management
- Full-stack application development
- PostgreSQL and relational data modelling
- Authentication and authorisation
- External API integration and data normalisation
- Product analytics and data visualisation
- Design systems and scalable CSS architecture
- Accessible and resilient user interfaces
- Automated testing and deployment

## Project origin

The initial product brief was provided by [Frontend Mentor](https://www.frontendmentor.io/) as part of its Product Challenges.

The application design, technical decisions, and implementation are developed independently.

## Author

Natalia Protasova

- [Portfolio](https://taliaprotasova.dev)
- [GitHub](https://github.com/talia-protasova)
