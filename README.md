This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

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

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Đăng nhập

Có hai tài khoản, đặt bằng biến môi trường (trên Vercel: Settings → Environment Variables, máy cá nhân: file `.env`).
Thiếu `AUTH_SECRET` hoặc `ADMIN_PASSWORD` thì toàn bộ app bị khóa.

| Biến | Ý nghĩa |
|---|---|
| `AUTH_SECRET` | Chuỗi ngẫu nhiên từ 32 ký tự, tạo bằng `openssl rand -hex 32` |
| `ADMIN_USERNAME` | Tên tài khoản admin, mặc định `admin` |
| `ADMIN_PASSWORD` | Mật khẩu admin, từ 8 ký tự. Admin vào được mọi mục |
| `STAFF_USERNAME` | Tên tài khoản nhân viên, mặc định `staff` |
| `STAFF_PASSWORD` | Mật khẩu nhân viên, từ 8 ký tự. Vào được mọi mục trừ Sổ Quỹ. Bỏ trống thì tắt tài khoản này |

Đổi tên hoặc mật khẩu sẽ đăng xuất các phiên của tài khoản đó.
