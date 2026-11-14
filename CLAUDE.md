# CLAUDE.md

HUB — đồ án môn Intelligent Systems (CO5119, HCMUT): web thương mại điện tử thời trang có gợi ý Top-12,
Random Forest làm ranker trên dữ liệu thật H&M Personalized Fashion Recommendations (Kaggle).
Tổng quan, tài khoản demo, kết quả thực nghiệm: xem [README.md](README.md) — đó là nguồn sự thật, không chép lại ở đây.

## Quy tắc khi hỗ trợ viết báo cáo / paper

Phần lớn công việc trong repo này là viết và chỉnh báo cáo học thuật. Tuân thủ nghiêm:

1. **Phạm vi**
   - Chỉ làm đúng việc được yêu cầu, không làm thêm.
   - Yêu cầu mơ hồ (ví dụ "mở", "xem") → hỏi lại 1 câu ngắn để xác nhận trước khi làm.
   - Không tự thêm mục, đoạn hoặc phần mới (Contributions, Organization, Related Work…) nếu không được yêu cầu.
2. **Nội dung và số liệu**
   - Không bịa số liệu, kết quả, tên dataset, trích dẫn hay nguồn tham khảo.
   - Không thêm số liệu mới ngoài những gì người dùng cung cấp.
   - Gặp con số chưa rõ nguồn: kiểm tra và báo đúng/sai, có nguồn hay không — không tự sửa hoặc tự thay.
   - Thiếu thông tin: ghi rõ `[CẦN BỔ SUNG: ...]` thay vì tự điền.
3. **Giữ nguyên bản gốc**
   - Không đổi ý, thuật ngữ kỹ thuật, tên hệ thống, kiến trúc hoặc thông số (ví dụ: 200 cây, Four-Tier, half-life).
   - Khi chỉnh sửa chỉ sửa câu chữ, ngữ pháp, độ mạch lạc, và liệt kê những chỗ đã sửa.
4. **Kiểm chứng**
   - Khi được hỏi "đúng không / hợp lý không": chỉ đánh giá và nêu nguồn (nếu có), không viết lại văn bản.
   - Phân biệt rõ: điều đã xác minh, điều không xác minh được, và ý kiến riêng.
5. **Định dạng trả lời**
   - Ngắn gọn, đúng trọng tâm, bằng tiếng Việt; văn bản paper tiếng Anh giữ tiếng Anh.
   - Cuối câu trả lời, nêu ngắn gọn các điểm chưa chắc thay vì suy đoán.

Nếu một quy tắc xung đột với yêu cầu cụ thể, hỏi người dùng trước khi làm.

### Nguồn số liệu để đối chiếu

Khi kiểm chứng số liệu trong báo cáo, đối chiếu với (theo thứ tự tin cậy):
1. Kết quả chạy thật: `data_scientist/runs/<run_id>/summary.json`, `error_analysis.json`, `insights.json`; danh sách lần chạy ở `data_scientist/runs/runs.json`.
2. Mã nguồn: siêu tham số RF, feature, ứng viên, metric trong [data_scientist/hm_pipeline/hub_pipeline.py](data_scientist/hm_pipeline/hub_pipeline.py); quy đổi giá `HM_PRICE_TO_VND` trong [backend/core/config.py](backend/core/config.py).
3. [README.md](README.md) mục 4 (bảng kết quả).

Các bản báo cáo khác (Markdown, PDF, LaTeX) là sản phẩm phái sinh, không phải nguồn gốc của số liệu.

## Tài liệu báo cáo — đâu là gì

| Vị trí | Nội dung |
|---|---|
| `format_latex/` | Báo cáo LaTeX tiếng Anh theo mẫu HCMUT. `main.tex` `\input` 9 file trong `sections/Introduction/` + `sections/Conclusion/conclusion.tex`; `references.bib` (BibTeX, style `plain`); ảnh trong `images/`. Dùng `inputenc` utf8 (pdfLaTeX được). |
| `format_latex_vi/` | Bản dịch tiếng Việt của `format_latex/`, cùng cấu trúc file. **Bắt buộc XeLaTeX/LuaLaTeX** (fontspec + TeX Gyre, babel vietnamese); `main.tex` báo lỗi nếu chạy pdfLaTeX. Ghi chú chuyển đổi trong `format_latex_vi/README.md`. |
| `format_latex*.zip` | Bản nén để upload lên Overleaf — cần nén lại sau khi sửa nguồn. |
| `docs/reports/*.md` | Báo cáo Markdown: `REPORT_HCMUT_STANDARD.md` (EN), `REPORT_HCMUT_TIENG_VIET.md` (VI), `REPORT.md`. |
| `REPORT_INTELLIGENT_SYSTEMS_HUB*.pdf` (gốc repo, bản sao trong `docs/reports/`) | PDF sinh bằng ReportLab từ `scripts/reports/generate_pdf_report.py` / `_vi.py` — nội dung viết cứng trong script Python, không đọc từ Markdown/LaTeX. Script dùng đường dẫn tuyệt đối `D:\HTTM\...` và font Windows (`C:\Windows\Fonts`). |
| `docs/diagrams/` | 4 sơ đồ Excalidraw (kiến trúc 4 tầng, use case, pipeline huấn luyện, session re-ranking), mỗi sơ đồ có bản `_vi`. Script Node (`generate_*.js`, `build_diagrams.js`) xuất PNG; có `package.json` riêng (playwright-core, roughjs). |
| `docs/report_assets/` | Ảnh chụp UI và biểu đồ EDA dùng trong báo cáo. |
| `docs/slides/SLIDES.md`, `docs/specs/HUB_UI_SPEC.md` | Slide bảo vệ, đặc tả UI. |
| `scripts/patches/` | Script một lần để vá báo cáo (ký hiệu toán, ngắt trang, mục rubric…) — lịch sử, không phải pipeline cần chạy lại. |

Khi sửa nội dung một phần báo cáo, lưu ý các bản EN/VI và các định dạng (LaTeX / Markdown / PDF-script) **không tự đồng bộ**; hỏi người dùng có cần cập nhật bản tương ứng không, đừng tự sửa.

## Mã nguồn hệ thống

```
backend/        FastAPI + SQLAlchemy (chạy từ trong backend/, import tuyệt đối kiểu `from core.config import settings`)
  main.py       tạo bảng, seed admin kuroisme/123456, mount /images, đăng ký router, khởi động 2 scheduler
  routers/ → services/ → repositories/ → models/ ; schemas/ là Pydantic
  services/hm_pipeline_service.py  điều phối pipeline (push Kaggle kernel / chạy local, lịch 02:00, nạp kết quả vào DB)
  services/session_rerank.py       sắp xếp lại gợi ý theo hành vi trong phiên
  tests/        pytest; conftest.py dùng SQLite + HM_RUNS_DIR tạm, không đụng DB thật
front-end/      React 18 + Vite 6 + TypeScript + Tailwind 4; routes.tsx phân quyền theo role; services/api.ts gọi backend
data_scientist/hm_pipeline/hub_pipeline.py  pipeline ML độc lập (chạy trên Kaggle hoặc local với data/hm/)
data_scientist/runs/   kết quả từng lần chạy (+ _kernel/ là bản script đẩy lên Kaggle)
data_scientist/images/ ảnh sản phẩm H&M, phục vụ qua /images
```

Ba role: Buyer, Admin, Data Scientist (`front-end/src/config/roles.ts`, `backend/models/user_model.py`).

## Lệnh

Môi trường: conda env `hub` (Python 3.11, `environment.yml`), Node ≥ 18. Shell mặc định là PowerShell trên Windows.
Script npm gọi `python -m ...` nên phải `conda activate hub` trước (Python của env: `C:\Users\Admin\anaconda3\envs\hub\python.exe`).

```powershell
npm run setup          # lần đầu: npm install (root + front-end) + tạo conda env hub
npm run dev            # backend :8000 + frontend :5173
npm run dev:be / dev:fe
npm test               # pytest backend/tests (API + pipeline)
npm run typecheck      # tsc front-end
npm run build          # tsc + vite build

# Chạy một test:
conda activate hub; cd backend; python -m pytest -q tests/test_pipeline.py -k <tên_test>

# Biên dịch LaTeX tiếng Việt (trong format_latex_vi/):
latexmk -xelatex main.tex
```

Backend đọc `backend/.env` (`DATABASE_URL`, `SECRET_KEY`, …; xem `backend/core/config.py`). DB mặc định là SQLite `backend/recommendation_system.db` (được commit). `backend/scripts.sql` sinh từ model qua `backend/scripts/dump_schema.py`.

## Lưu ý

- Không commit file lớn mới (video, zip, PDF) nếu không được yêu cầu; repo đã chứa sẵn nhiều file nhị phân lớn.
- Comment và tên test trong code viết bằng tiếng Việt (ví dụ `test_feature_khong_doi_khi_them_du_lieu_tuong_lai`); giữ nguyên phong cách đó.
- Chống rò rỉ dữ liệu theo thời gian là bất biến quan trọng của pipeline: feature chỉ được tính từ giao dịch trước cutoff, có test bảo vệ.
