This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

依存関係はリポジトリルートで入れます。

```bash
npm ci
```

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

Next.js の App Router はルーティングと metadata（OGP）に使います。データの取得に SSR は使わず、ブラウザから API を呼びます。画面の機能は Bulletproof React の構成で `src/features/persons` に置き、外からは公開口だけを import します。`src/app/page.tsx` 自体は Server Component のままです。

```ts
import { Persons } from "@/features/persons";
```

トップページの人物一覧の下には、`@/features/interactive-demo` から呼び出す 3D・サウンドデモがあります。`src/features/interactive-demo/components/InteractiveDemo.tsx` がブラウザで `lib/cube-demo.ts` を読み込み、Three.js で描画し、サウンドをオンにしたときだけ Tone.js で発音します。デモに API や静的なモデル・音声ファイルは不要です。確認手順は [ローカル開発の補足](../../docs/local.md#3dサウンドデモの確認) を参照してください。

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
