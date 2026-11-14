# Báo cáo HUB bằng LaTeX tiếng Việt

Bản tiếng Việt được chuyển từ bộ nguồn `format_latex/` trong dự án, gồm đầy đủ 10 phần nội dung, công thức, hai thuật toán, bảng đánh giá và tài liệu tham khảo. Thông tin thành viên và năm học theo bản LaTeX gốc. Tên `Tan Khanh Phong` được giữ nguyên vì nguồn chưa có tên tiếng Việt có dấu.

## Biên dịch trên Overleaf

1. Chọn **New Project → Upload Project**, tải tệp `format_latex_vi.zip` lên.
2. Chọn `main.tex` làm **Main document** nếu Overleaf chưa tự chọn.
3. Trong **Settings / Compiler**, chọn **XeLaTeX** (cũng hỗ trợ LuaLaTeX).
4. Nhấn **Recompile**. Nếu mục lục hoặc tham chiếu chưa cập nhật, biên dịch lại.

Không dùng pdfLaTeX. Nguồn sử dụng UTF-8, `fontspec`, Babel tiếng Việt và bộ font TeX Gyre có sẵn trong các bản TeX Live đầy đủ. Không cần bật shell escape.

## Biên dịch cục bộ

Cần TeX Live hoặc MiKTeX với XeLaTeX, BibTeX và các gói được khai báo trong `main.tex`. Chạy từ thư mục chứa `main.tex`:

```text
xelatex -interaction=nonstopmode -halt-on-error main.tex
bibtex main
xelatex -interaction=nonstopmode -halt-on-error main.tex
xelatex -interaction=nonstopmode -halt-on-error main.tex
```

Hoặc dùng `latexmk -xelatex main.tex` nếu đã cài latexmk. Kết quả là `main.pdf`.

## Cấu trúc

- `main.tex`: cấu hình font tiếng Việt, trang bìa, mục lục, phân công và ghép nội dung.
- `sections/Introduction/`: chín phần nội dung chính.
- `sections/Conclusion/conclusion.tex`: kết luận và lời cảm ơn.
- `images/`, `hcmut.png`: hình ảnh và logo dùng trong báo cáo.
- `references.bib`: thư mục tài liệu tham khảo, giữ nguyên tên công trình và tác giả.

Bốn sơ đồ kiến trúc, ca sử dụng, quy trình huấn luyện và luồng tái xếp hạng dùng hình tiếng Việt `_vi.png` có sẵn. Nhãn nằm trong ảnh biểu đồ EDA và ảnh chụp giao diện được giữ nguyên; chú thích bên dưới đã dịch sang tiếng Việt.

## Các hiệu chỉnh khi chuyển đổi

- Chỉnh bảng và công thức dài cho khổ A4; Việt hóa mục lục, chú thích hình/bảng, đầu trang/chân trang và từ khóa thuật toán.
- Sửa dấu phân cách toán học bị thiếu trong thuật toán 1. Tách ký hiệu dữ liệu lịch sử và tuần nhãn để mô tả đúng việc chỉ dùng tương lai làm nhãn huấn luyện; cửa sổ truy hồi không gồm mốc cắt.
- Sửa mức tăng MAP@12 của cấu hình có tái xếp hạng phiên so với BL2 từ `20.7%` thành `24.2%`, tính bằng `(0.03102 / 0.02498 - 1) × 100%`. Các điểm số đánh giá được giữ nguyên.
- Đổi cách diễn đạt “mã hóa mật khẩu” thành “băm mật khẩu” và tránh diễn đạt các cơ chế bảo mật như bảo đảm tuyệt đối.

Các thống kê và kết quả thực nghiệm được chuyển từ tài liệu gốc, không phải một lần chạy đánh giá mới. Bản nguồn đã được kiểm tra tĩnh về tệp đầu vào, ảnh, tham chiếu, trích dẫn và cặp môi trường LaTeX. Chưa biên dịch/render PDF trong môi trường hiện tại do chưa có bộ TeX.
