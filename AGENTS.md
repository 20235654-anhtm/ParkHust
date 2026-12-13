# Hướng dẫn cho AI agent

Web chọn nhà để xe cho sinh viên HUST. Next.js 16 + TypeScript + Tailwind + shadcn/ui (Base UI).

## Đọc trước khi code

1. `README.md`: chạy thử, thư mục, quy ước.
2. `docs/tong-quan.md`: ý tưởng và công thức cốt lõi.
3. Tài liệu liên quan đến việc đang làm: `docs/user-flow.md`, `docs/thiet-ke-bo-cuc-man-hinh.md` (nguồn chuẩn bố cục), `docs/component-hien-tai.md`, `docs/kien-truc.md`.

## Quy tắc

- Không sửa tay `src/components/ui/`; thêm component bằng `npx shadcn@latest add <tên>`.
- shadcn ở đây dùng **Base UI**: dùng prop `render` thay cho `asChild`.
- Component chỉ hiển thị, nhận dữ liệu qua props; chỉ `page.tsx` (hoặc component cấp màn hình) đọc dữ liệu.
- Màu và nhãn 4 trạng thái chỉ lấy từ `src/lib/status.ts`.
- Tên file kebab-case, component PascalCase, mỗi component một file; dòng đầu ghi chú thuộc chức năng số mấy (bảng ở `docs/tong-quan.md`).
- Không thêm màn hình hoặc tính năng ngoài thiết kế. Chỗ chưa rõ: làm cách đơn giản nhất và ghi `// TODO:`.
- Muốn cài thư viện mới: hỏi người dùng trước.
- Xong việc: `npm run build` và `npm run lint` phải sạch lỗi. Khi sửa component hoặc kiến trúc, cập nhật file tương ứng trong `docs/`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
