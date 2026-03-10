# Gemini Test Gen Tool

このディレクトリは、既存のリポジトリにコピーして独立して動作するように設計されています。

## セットアップ

1. `tools` ディレクトリをリポジトリのルートにコピーします。
2. `tools` ディレクトリ内で依存関係をインストールします。
   ```bash
   cd tools
   npm install
   ```
3. リポジトリのルートに `.env` ファイルを作成し、Gemini APIキーを設定します。
   ```env
   GEMINI_API_KEY=あなたのキー
   ```

## 使い方

### Web UI
ブラウザで操作してテストを生成・保存できます。
```bash
npm run dev
```
`http://localhost:3000` にアクセスしてください。

### CLI
ターミナルから直接実行できます。単一ファイル、ディレクトリ、または設定ファイル（JSON）を指定可能です。

#### 基本的な使い方
```bash
# 単一ファイル
npx tsx cli.ts ../src/your-file.ts

# ディレクトリ配下を一括処理
npx tsx cli.ts ../src/services
```

#### 設定ファイル（JSON）の使用
複雑な設定は JSON ファイルで管理できます。
```bash
npx tsx cli.ts --config test-gen.config.json
```

**設定ファイルの例 (`test-gen.config.json`):**
```json
{
  "targets": ["../src/components", "../src/utils"],
  "framework": "vitest",
  "outputDir": "../tests/generated",
  "recursive": true
}
```

#### オプション
- `-c, --config <path>`: 設定ファイルのパス
- `-f, --framework <name>`: テストフレームワークの指定 (vitest, jest)
- `-o, --output <path>`: 出力先ディレクトリ（ディレクトリ構造を維持して保存されます）
- `-d, --dry-run`: ファイルに保存せずコンソールに出力
- `-r, --recursive`: ディレクトリを再帰的にスキャン (デフォルト: true)

## NPM での利用
このツールは NPM パッケージとして公開可能な構成になっています。
リポジトリにインストールして利用する場合は以下のように実行できます（公開後）。
```bash
npm install -D gemini-test-gen
npx gemini-test-gen ../src/file.ts
```

## 特徴
- リポジトリのルートにある `package.json` や `src` を変更することなく動作します。
- 生成されたテストは、指定したファイルの隣（または指定したパス）に保存されます。
