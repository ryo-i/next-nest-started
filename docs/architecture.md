# アーキテクチャ

人物一覧の取得と登録を、次の機能の見本にしています。

## バックエンド

レイヤードアーキテクチャです。機能モジュール `persons/` の中を、プレゼンテーション層、ドメイン層、データアクセス層に分けています。Prisma はデータアクセス層だけが使います。機能をまたいで使う例外処理、検証、データベース接続は `common` や専用のモジュールに置き、他の機能の Service や Repository の中は import しません。HTTP の形は Controller、ユースケースは Service、問い合わせの形は Repository に置きます。Prisma の型は Repository の外に出しません。他の機能が必要なら、そのモジュールが公開した Service だけを使います。

```
PersonsController → PersonsService → PersonsRepository → Prisma
```

- `persons/persons.controller.ts` : プレゼンテーション層（エンドポイント）
- `persons/dto/` : プレゼンテーション層（リクエスト/レスポンス DTO + Swagger / class-validator）
- `persons/persons.service.ts` : ドメイン層（ユースケース）
- `persons/person.ts` : ドメイン型
- `persons/persons.repository.ts` : データアクセス層（Prisma）
- `app.controller.ts` : ルートメッセージ
- `common/filters/global-exception.filter.ts` : グローバルエラーハンドリング

認証・設定ライブラリは未導入です。必要になったときの候補:

- 認証: `@nestjs/jwt` + Passport（JWT。フロントの Auth.js と対になる）。秘密の置き方は [deploy.md](deploy.md#秘密と公開範囲)
- 設定: `@nestjs/config`（環境変数の型付き読み込み）
- レート制限: `@nestjs/throttler`
- ログ: nestjs-pino
- ヘルスチェック: `@nestjs/terminus`

## フロントエンド

Next.js の App Router はルーティングと metadata（OGP）に使います。人物一覧の取得には SSR を使わず、ブラウザから API を呼びます。

画面の機能は Bulletproof React の feature-based 構成で、`features/persons/` にまとめます。feature をまたぐ UI は `components` に置き、そこから feature を import しません。`features` 同士は import しません。ページは各 feature の `index` だけを使います。サーバーで metadata を取るときだけ、`"use client"` の外にある API を直接 import します。

title と description はページの metadata に置きます。`og:title` と `og:description` も同じ文にします。画面の見出しと title は同じでなくてよいです。条件が URL にある一覧は、`generateMetadata` がパスとクエリから title と description を作ります。件数は使いません。ページ番号と、何件中の何件かは画面に残し、title と description には入れません。URL に名前が無い1件のページは、`generateMetadata` が API から名前を取ります。文章が決まっているページは metadata に直接書きます。

```
Page → Feature（Component / Hook / API） → 共通 axios クライアント
```

- `app/layout.tsx` : ルート layout。`lang="ja"`、サイト名の metadata
- `app/page.tsx` : トップページ（Server Component）。人物一覧と 3D・サウンドデモを各 feature の公開口から呼ぶ
- `features/persons/index.ts` : feature の公開口。`"use client"` の境界にし、ページ本体は Server Component のままにする
- `features/persons/components/Persons.tsx` : ロジックを持つラッパーコンポーネント
- `features/persons/components/PersonsStatus.tsx` : loading / error の表示コンポーネント
- `features/persons/components/PersonsView.tsx` : 表示専用コンポーネント（Storybook で利用）
- `features/persons/hooks/usePersons.ts` : データ取得ロジック
- `features/persons/api/person-api.ts` : Persons の API 呼び出し
- `features/persons/types/person.ts` : 生成型から `Person` / `CreatePersonDto` を再エクスポート
- `lib/api-client.ts` : 共通 axios クライアント
- `lib/openapi.d.ts` : OpenAPI から生成した型（直接編集しない）

状態管理・フォームライブラリは未導入です。必要になったときの候補:

- サーバー状態（API データ）: TanStack Query
- クライアント状態（画面をまたぐ UI）: Zustand
- フォーム: React Hook Form + Zod
- UI 部品: shadcn/ui（Tailwind と相性が良い）
- 認証: Auth.js（ログインを足すとき）

### 3D・サウンドデモ

Web 専用のため、`apps/frontend/src/features/interactive-demo/` に実装をまとめます。ページは `index.ts` の公開口だけを使います。

- `components/InteractiveDemo.tsx`：Client Component。マウント後にデモを動的に読み込み、アンマウント時に描画・イベント・音声のリソースを片付けます。
- `lib/cube-demo.ts`：Three.js で立方体を描画し、押した位置が立方体に当たったかを判定します。「サウンド」をオンにする操作で Web Audio を開始し、有効な間だけ Tone.js で音を合成します。端末で視差効果を減らす設定が有効なら、回転や揺れを停止します。

`next-expo-nest-started` から Web 版を移植しています。このリポジトリには Web 以外の呼び出し元がないため、別の workspace パッケージ、WebView、HTML の生成処理はありません。モデル・音声ファイル、NestJS の API や DB も不要です。

## API 型（OpenAPI）

```
backend DTO / Swagger
  → apps/backend/openapi.json
  → apps/frontend/src/lib/openapi.d.ts
  → axios（通信）
```

フロントの API 型は OpenAPI から生成します。feature の `types/` はその生成型を再エクスポートし、同じフィールドを手では書きません。backend の API を変えたら `npm run generate:api` で同期します。axios は通信担当のままです。バックエンドのドメイン型は `persons/person.ts` に置きます。

Swagger は NestJS の `@nestjs/swagger` でコードから自動生成しています。`POST /persons` は `CreatePersonDto` を使い、`ValidationPipe` が不要な項目の除去と型変換をします。

## サンプルデータとマスターデータ

今の `prisma/seed.ts` はローカル確認用のサンプルデータです。`Person` をすべて削除してから入れ直すので、起動時には実行しません。起動中の API が使わない seed の読み取りは、`src` に置かず `apps/backend/prisma/` に置きます。

```bash
docker compose exec backend npx prisma db seed
```

マスターデータを seed で入れるときは、API が登録するテーブルとは別のテーブルにします。`seed.ts` ではこちらで決めた `id` を `upsert` し、廃止は行を消さず `deletedAt` を更新します。すでにその `id` を参照している行は残ります。ローカル確認用のサンプルは `prisma/seed-dev.ts` に分け、必要なときだけコマンドで実行します。起動時には実行しません。

backend コンテナは、プロセスの起動前に `prisma migrate deploy` を実行します。適用済みの migration は再実行しません。新しい migration ファイルを作るときは `prisma migrate dev` を使います。

## 他のフレームワークとの比較

### フロントエンド

Next.js にしたのは、ルーティングと metadata（OGP）を画面側に置き、データの取得はブラウザから NestJS へ分けるためです。Vite の React だけだと、ファイルの配置がルートになることと、ページごとの title と description は標準では付きません。画面のまとまりを Bulletproof React の `features/` にするのは、ルーティングの `app/` と機能のコードを分けるためです。

- Next.js が決めているのは、`app/` がルーティングであることです。`features/` は Bulletproof の置き方で、Next.js の必須ではありません。
- Vue の Nuxt にすると、ルーティングは `pages/` になります。画面のまとまりは `features/` のまま置けます。ルーティングと OGP も持てます。
- Angular にすると、機能フォルダがフレームワークの単位になります。`src/app/<機能名>/` の中にコンポーネントとサービスを置きます。NestJS の機能モジュールに近い並びです。
- Astro は、記事やランディングページを中心にします。ページは `src/pages/` で、React の部品はページの一部に置きます。アプリ全体を `features/` にまとめる構成ではありません。
- SvelteKit は、小さなアプリから中規模のアプリまでよく使われます。ルーティングは `src/routes/` で、画面の部品はルートの隣か `src/lib/` に置きます。アプリ全体を `features/` にまとめる構成ではありません。
- Hugo と Eleventy は、記事やドキュメントの静的サイトでよく使われます。Hugo は `content/` と `layouts/`、Eleventy は Markdown とテンプレートです。`features/` でアプリ全体をまとめる構成ではありません。

### バックエンド

このスターターは、フロントと同じ TypeScript のモノレポにするため NestJS にしています。フォルダは NestJS の標準に従います。機能が外側で、その中が Controller、Service、Repository です。リクエストは Controller、ユースケースは Service、データベースは Repository の順です。この順は、フレームワークを変えても同じです。言語は、フレームワークと一緒に変わることが多いです。

- Spring Boot（Java）の企業案件では、外側が `controller`、`service`、`repository` になり、クラス名が機能名になることが多いです。機能を外側にする形もあります。
- .NET（C#）は、機能フォルダにまとめる縦割りなら NestJS に近いです。Domain、Application、Infrastructure、Api のプロジェクトに分ける形では、1つの機能フォルダには収まりません。
- Ruby on Rails（Ruby）、Laravel（PHP）、Django（Python）は、画面のテンプレートとデータベースを同じアプリに持ちます。フォルダは model、view、controller です。このスターターのように画面を Next.js、API を NestJS に分ける形とは違います。小さなアプリにも大きなアプリにも使われます。
- Go（Gin、Echo、標準ライブラリの `net/http`）は、API を書きます。フォルダの並びはフレームワークが決めません。`internal/<機能名>/` に入口と処理を置く形と、`handler`、`service`、`repository` を外側に置く形の両方があります。画面のテンプレートは同じアプリに持たないことが多いです。小さなサービスにも大きなサービスにも使われます。
- FastAPI（Python）は、API を中心にします。Django のような model、view、controller の並びはありません。`routers/` に機能ごとの入口を置き、処理とデータベースはその隣か、層のフォルダに分けます。画面のテンプレートを同じアプリに持つ必要はありません。小さな API にも大きな API にも使われます。
