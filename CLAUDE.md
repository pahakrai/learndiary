# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a Next.js 16.1.6 application named "learndiary" using the App Router architecture with TypeScript, React 19, Tailwind CSS v4, and Clerk authentication.

## Development Commands

### Start Development Server
```bash
npm run dev
```
Starts the Next.js development server on http://localhost:3000 with hot reload enabled.

### Build for Production
```bash
npm run build
```
Creates an optimized production build.

### Start Production Server
```bash
npm start
```
Runs the production server (requires running `npm run build` first).

### Lint Code
```bash
npm run lint
```
Runs ESLint with Next.js configurations (core-web-vitals and TypeScript rules).

## Architecture

### App Router Structure
This project uses Next.js App Router (not Pages Router). All routes are defined in the `app/` directory:
- `app/layout.tsx` - Root layout component with Geist font configuration and global metadata
- `app/page.tsx` - Homepage route component
- `app/globals.css` - Global styles with Tailwind CSS v4 and CSS custom properties

### TypeScript Configuration
- Path alias: `@/*` maps to the root directory (e.g., `@/app/page.tsx`)
- Strict mode enabled with ES2017 target
- JSX transform: `react-jsx` (modern JSX runtime, no need to import React)

### Styling
- Tailwind CSS v4 with PostCSS plugin (`@tailwindcss/postcss`)
- Dark mode support via `prefers-color-scheme` media query
- Custom CSS properties defined in `globals.css` for theme colors
- Geist Sans and Geist Mono fonts loaded via `next/font/google`

### Key Dependencies
- Next.js 16.1.6 with App Router
- React 19.2.3
- TypeScript 5
- Tailwind CSS v4
- ESLint with Next.js configurations
- Clerk for authentication

## Authentication with Clerk

This application uses [Clerk](https://clerk.com) for authentication and user management.

### Setup
- Environment variables are configured in `.env.local` (excluded from git)
- Middleware is configured in `middleware.ts` using `clerkMiddleware()` from `@clerk/nextjs/server`
- The app is wrapped with `<ClerkProvider>` in `app/layout.tsx`

### Key Files
- `middleware.ts` - Clerk middleware protecting routes
- `.env.local` - Environment variables for Clerk API keys (NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, CLERK_SECRET_KEY)
- `app/layout.tsx` - ClerkProvider wrapper and authentication UI components

### Authentication Components
Use these Clerk components from `@clerk/nextjs`:
- `<SignInButton>` - Trigger sign-in flow
- `<SignUpButton>` - Trigger sign-up flow
- `<UserButton>` - User profile dropdown (when signed in)
- `<SignedIn>` - Conditionally render content for authenticated users
- `<SignedOut>` - Conditionally render content for unauthenticated users

### Server-Side Auth
For server components and API routes, use:
```typescript
import { auth } from "@clerk/nextjs/server";

export default async function Page() {
  const { userId } = await auth();
  // Use userId for authenticated requests
}
```

### Important Notes
- Always use `clerkMiddleware()` (not the deprecated `authMiddleware()`)
- Import server utilities from `@clerk/nextjs/server`
- Import React components from `@clerk/nextjs`
- Never commit real API keys to version control
