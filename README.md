# Bookshelf | Personal Reading List

A personal reading tracker for discovering books, organising a personal library, tracking reading progress, and exploring reading habits over time.

**Project status:** In development

Implemented so far: the Angular and SCSS foundation, local variable fonts, persistent system/light/dark theme selection, an editorial landing page, and responsive public and application layouts. The guest route provides a read-only preview of six sample books, including missing-cover handling. Account creation and library operations are not available yet.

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

## Technology decisions

### Angular and TypeScript

Angular provides a structured foundation for an application with multiple feature areas, asynchronous data flows, authenticated routes, and reusable UI components.

TypeScript is used to maintain clear data contracts between application layers, external API responses, and database models.

### Signals and RxJS

Angular Signals are intended for reactive application and UI state, while RxJS will be used where asynchronous streams, request cancellation, and more complex event flows are appropriate.

### SCSS and CSS architecture

The styling system is built around SCSS, CSS custom properties, ITCSS principles, and BEM naming conventions.

This approach allows me to maintain explicit control over component styling, design tokens, responsive behaviour, accessibility, and theme support without relying on a utility-first CSS framework.

### PostgreSQL and Supabase

Supabase provides the infrastructure for authentication and persistent application data, while PostgreSQL makes it possible to work with relational data models, constraints, relationships, migrations, and database queries.

This is also an opportunity to deepen my practical experience with SQL, database design, data integrity, and access control.

### Open Library API

Book metadata comes from an external service rather than a predefined catalogue.

Working with real book data introduces practical engineering challenges, including inconsistent metadata, missing covers, multiple editions, different ISBN formats, duplicate records, and incomplete descriptions.

The application will include a dedicated data normalisation layer to handle these inconsistencies before the data reaches the UI.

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
