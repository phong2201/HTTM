# Đánh giá báo cáo HUB theo rubric Intelligent Systems

**Điểm chấm thử dựa trên hồ sơ và mã nguồn là 74/94.** Còn 6 điểm Live Demo & Q&A chờ đánh giá trực tiếp. Phạm vi là bản PDF `format_latex__2_ (1).pdf` do nhóm cung cấp. Số trang trong tài liệu này tính cả bìa.

## Việc cần sửa trước khi nộp

1. **Cập nhật thông tin môn học và giảng viên.** Theo ảnh thông tin lớp, môn là **Intelligent Systems (CO3041)**, giảng viên là **Nguyễn Minh Tâm**, lớp **CC01**, học kỳ hiển thị là **CLC_HK261**. Bìa hiện ghi *PhD. Quan Thanh Tho* và *CO5119*. Chân trang cũng ghi *CO5119* và *Academic Year 2025–2026*. Cần thay thông tin tại bìa, chân trang và các vị trí lặp lại. Xác nhận cách ghi năm học và chức danh chính thức trước khi xuất PDF. Ảnh cung cấp tên giảng viên và mã học kỳ. [Nguồn LaTeX của bìa và chân trang](../../format_latex/main.tex)
2. **Đồng bộ sơ đồ với hiện thực.** Sửa mã use case trong Hình 3, chọn **UC-04 View Personalized Recommendations** và **UC-07 Retrain Model** làm hai use case mô tả chi tiết. Cập nhật Hình 13, 17 và 25 theo luồng huấn luyện, xuất kết quả, nạp DB và phục vụ gợi ý. Thay ảnh sai màn hình ở Hình 16 và 28, làm rõ phiên bản ở Hình 26–27.
3. **Phân biệt ba mức Top-K.** Buyer Home hiện yêu cầu **5 sản phẩm**. PDF mô tả Buyer Home gọi `k=12`. Lần chạy chính đánh giá ở **K=12** và có cấu hình xuất tối đa **50 ứng viên mỗi khách**. Đối chiếu lại nội dung PDF, giao diện và demo. [Buyer Home](../../front-end/src/pages/buyer/HomePage.tsx) · [Pipeline](../../data_scientist/hm_pipeline/hub_pipeline.py)
4. **Bổ sung bằng chứng cho yêu cầu phi chức năng, kiểm thử và bàn giao.** Nêu tiêu chí nghiệm thu và phạm vi phép đo. Cập nhật bằng chứng kiểm thử, link mã nguồn và link demo. Giải thích tỷ lệ trong bảng phân công và khai báo Generative AI theo việc sử dụng thực tế của nhóm. Đưa hướng dẫn lấy tệp kết quả thực nghiệm vào gói bàn giao vì thư mục `data_scientist/runs/` đang bị Git bỏ qua. [README](../../README.md) · [Slide](../slides/SLIDES.md) · [Quy tắc Git](../../.gitignore)

## Chấm theo rubric

| Hạng mục | Điểm đề xuất | Căn cứ |
|---|---:|---|
| Problem & requirements | **7/10** | Bài toán, phạm vi và ba actor rõ. Yêu cầu chức năng có trong scope và use case. Yêu cầu phi chức năng thiếu tiêu chí nghiệm thu nhất quán. |
| Analysis & design | **9/15** | Use case **4/8** vì mã UC trong sơ đồ lệch phần mô tả và có 8 mô tả chi tiết so với 1–2 đề yêu cầu. Kiến trúc, luồng dữ liệu và UI **5/7** vì một số hình sai luồng hoặc sai màn hình. |
| Data & ML workflow | **14/15** | Nguồn và tiền xử lý **7/7**. Chia tập, chống rò rỉ và workflow **7/8** vì mã và test xác nhận cutoff, còn sơ đồ pipeline dùng cấu hình khác lần chạy chính. |
| Algorithm & evaluation | **22/25** | Lựa chọn và giải thích Random Forest **7/7**. Hiện thực **8/10**. Metric, baseline và phân tích lỗi **7/8**. Kết quả offline khớp tệp run. Cần sửa mô tả serving và giới hạn kết luận từ Bảng 9. |
| System & integration | **20/25** | MVP và luồng sử dụng **7/10**. Tích hợp Random Forest **10/10**. Kiểm thử và xử lý đầu vào **3/5** vì PDF thiếu bằng chứng kiểm thử tập trung và §7.3 ghi nhận thiếu kiểm tra quyền ở API theo người dùng. |
| Demo & report | **2/4** cho hồ sơ. **6 điểm chờ chấm** | Có bảng phân công, README, slide Markdown và video trong repo. PDF thiếu liên kết bàn giao và khai báo AI. Live Demo & Q&A chưa được đánh giá. |

## Kiểm tra từng phần

### Bìa, mục lục và Task Distribution · trang 1–5

- Có tên đề tài và bảng phân công theo từng thành viên. Cả ba dòng đều ghi **100%** trong cột *Contribution*. Cần xác nhận đây là tỷ lệ hoàn thành phần việc hay tỷ trọng đóng góp nhóm.
- Trang 4 còn placeholder cho liên kết mã nguồn và demo. Thông tin môn học và giảng viên cần cập nhật theo mục đầu tiên.
- Bản PDF được chấm chưa có khai báo Generative AI. Script sinh một bản báo cáo khác có phần khai báo để nhóm đối chiếu và xác nhận. [Script báo cáo](../../scripts/reports/generate_pdf_report.py)

### §1 Introduction · trang 6–7

- Nêu rõ bài toán dự đoán sản phẩm mua tuần kế tiếp, người dùng mục tiêu và vai trò Buyer, Admin, Data Scientist.
- Cần đặc tả yêu cầu phi chức năng bằng tiêu chí có thể kiểm chứng. Phần scope hiện đã mô tả các chức năng chính.
- Câu giới thiệu gắn **1.371.980 khách** với giao dịch. §5.2 phân biệt tổng số khách trong `customers.csv` với **1.362.281 khách** có giao dịch. [Thống kê dữ liệu](../../data_scientist/dataset_stats/dataset_stats.json)

### §2 Base Theory · trang 8–12

- Giải thích được Gini, bootstrap, lấy mẫu đặc trưng, lấy mẫu âm và cách dùng `predict_proba` để xếp hạng. Công thức (2) dùng độ giảm Gini, nên thuật ngữ *Gini impurity decrease* chính xác hơn *Information Gain*.
- Gọi đầu ra là *ranking score* trong phần mô tả hiện thực vì mô hình được huấn luyện sau khi lấy mẫu âm. Làm rõ số lượng dùng để đánh giá, xuất ứng viên và hiển thị trên web. [Tài liệu scikit-learn](https://scikit-learn.org/stable/modules/generated/sklearn.ensemble.RandomForestClassifier.html)

### §3 Use-Case Diagram · trang 12–30

- Mô tả có tiền điều kiện, hậu điều kiện, luồng chính và ngoại lệ. Phần chi tiết hiện có 8 use case, trong khi rubric yêu cầu 1–2 use case trọng tâm.
- Hình 3 gắn **UC-01** cho duyệt catalogue và **UC-02** cho gợi ý cá nhân hóa. Phần mô tả dùng **UC-01** cho đăng nhập và **UC-04** cho gợi ý. Cần đồng bộ mã và tên luồng.
- Trang PDF 26 trống ngoài đầu và chân trang.

### §4 System Design · trang 30–40

- Phần chữ mô tả đúng hướng kiến trúc Four-Tier và luồng điểm gợi ý từ tệp xuất vào DB. **Hình 13** ghi 14 đặc trưng và mô hình lưu `.pkl`. **Hình 17** vẽ RF chạy `predict_proba` trong request, trong khi API đọc điểm đã tính sẵn rồi re-rank. Mốc P95 dưới **50 ms** ở Hình 17 cũng mâu thuẫn với **77,2 ms** ở đoạn bên dưới. [Dịch vụ gợi ý](../../backend/services/recommendation_service.py)
- **Hình 16** hiển thị *Admin CRUD* và có chú thích *Admin sales dashboard*. Thay ảnh hoặc sửa chú thích theo nội dung muốn minh họa.
- Đã đối chiếu **24/24 bản ghi gợi ý active** trong SQLite với `recommendations.csv` theo khách, sản phẩm, hạng và điểm. Đây là bằng chứng kết quả Random Forest được tích hợp vào dữ liệu phục vụ.

### §5 Data Pipeline · trang 40–49

- Đã xác minh nguồn H&M thật, cấu hình **6 tuần nhãn / 16 tuần lịch sử**, cửa sổ **7.516.884 giao dịch** và **810.366 dòng fit**. Test bảo vệ cutoff đã qua. [Nguồn H&M](https://www.kaggle.com/competitions/h-and-m-personalized-fashion-recommendations/data) · [Kết quả lần chạy](../../data_scientist/runs/run_20261114_030759/summary.json)
- §5.5.3 mô tả thiếu ngoại lệ khi điền giá trị khuyết. Hai đặc trưng hạng bestseller dùng `99`. Một số trường đã định nghĩa dùng `0` và các giá trị khuyết còn lại trong vector dùng `−1`. [Mã tạo đặc trưng](../../data_scientist/hm_pipeline/hub_pipeline.py)

### §6 AI Training · trang 49–58

- Bảng 6–9 có thể đối chiếu với các tệp run. Random Forest đạt **MAP@12 0,03106 validation** và **0,03193 test**, hơn BL2 tương ứng **25,4%** và **25,5%**. Candidate recall và phân tích cold start có nguồn. [Định nghĩa MAP@12 của Kaggle](https://www.kaggle.com/c/h-and-m-personalized-fashion-recommendations/) · [Kết quả lần chạy](../../data_scientist/runs/run_20261114_030759/summary.json) · [Phân tích lỗi](../../data_scientist/runs/run_20261114_030759/error_analysis.json)
- **Hình 25** còn ghi 14 đặc trưng, cửa sổ 8 tuần và lưu `.pkl`. **Hình 26–27** dùng cấu hình hoặc số liệu cũ. **Hình 28** hiển thị màn đăng nhập trong khi chú thích ghi *Model Metrics page*.
- Bảng 9 cho thấy điểm tăng qua các cấu hình đã chạy. Lần cuối đổi đồng thời số tuần nhãn và cửa sổ lịch sử, nên bảng chưa cho thấy tác động riêng của số tuần nhãn.
- §6.5 còn placeholder về kết quả online. Nếu nhóm chưa có đủ lưu lượng thật, ghi rõ tình trạng dữ liệu. Các bảng offline đã cung cấp kết quả đánh giá theo rubric.

### §7 Conclusion và References · trang 58–63

- Nêu được các giới hạn về độ phủ ứng viên, cold start, dữ liệu tĩnh và cách đo impression ở cấp API.
- Câu “trained and evaluated on the 31.8 million transactions” cần phân biệt quy mô bộ dữ liệu nguồn với cửa sổ giao dịch đã dùng và số dòng fit.
- Danh mục có nguồn chính cho Random Forest và H&M. Một số mục xuất hiện do `\nocite{*}` và chưa được dẫn trong nội dung. [Mã LaTeX](../../format_latex/main.tex)

## Kiểm thử và phần chưa xác minh

- Đã chạy **33/33 test backend** và `npm run typecheck` thành công. Bộ kiểm thử API chạy ngoài sandbox để `TestClient` mở socket loopback. README và slide còn ghi **27 test** và dùng cấu hình thực nghiệm cũ. [Kiểm thử backend](../../backend/tests) · [README](../../README.md) · [Slide](../slides/SLIDES.md)
- Cần xác minh phép đo **P95 77,2 ms**, mốc **17 phút** từ lúc đẩy job đến lúc hoàn tất và kết quả online trên lưu lượng thật.
- Live Demo & Q&A cần được đánh giá trực tiếp. Chức danh của giảng viên và cách ghi năm học trên bìa cần xác nhận theo thông tin chính thức của lớp.
