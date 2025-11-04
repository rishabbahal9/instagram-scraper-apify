This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Instagram Scraper Setup

This project uses Apify Instagram Scraper to fetch the last 5 posts from public Instagram profiles.

### Prerequisites

1. **Get an Apify API Token**:
   - Sign up at [Apify](https://apify.com/)
   - Go to [Account Integrations](https://console.apify.com/account/integrations)
   - Copy your API token

2. **Configure Environment Variables**:
   - Create a `.env.local` file in the root directory
   - Add your Apify token:
     ```
     APIFY_TOKEN=your_apify_token_here
     ```

### Getting Started

First, install dependencies and run the development server:

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

### Usage

1. Enter a public Instagram username in the input field
2. Click "Fetch Posts" to retrieve the last 5 posts
3. View the posts with images, captions, likes, and comments counts

**Note**: Only public Instagram profiles can be scraped. Private accounts will not return any data.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
