"""Thống kê mô tả bộ dữ liệu H&M Personalized Fashion Recommendations cho báo cáo HUB.
Chạy trên Kaggle (dataset gắn sẵn). Xuất /kaggle/working/dataset_stats.json.
Mỗi số liệu kèm định nghĩa cách tính trong khóa "_defs".
"""
import glob
import json
from pathlib import Path

import numpy as np
import pandas as pd

hits = glob.glob("/kaggle/input/**/transactions_train.csv", recursive=True)
D = Path(hits[0]).parent
OUT = Path("/kaggle/working")
S, DEFS = {}, {}


def put(key, value, definition):
    S[key] = value
    DEFS[key] = definition


# ---------------------------------------------------------------- articles
art = pd.read_csv(D / "articles.csv", dtype={"article_id": np.int32})
put("articles_rows", int(len(art)), "Số dòng articles.csv")
put("articles_columns", int(art.shape[1]), "Số cột articles.csv")
S["articles_column_names"] = list(art.columns)
put("articles_product_codes", int(art["product_code"].nunique()), "Số product_code phân biệt")
put("articles_product_groups", int(art["product_group_name"].nunique()), "Số product_group_name phân biệt")
put("articles_product_types", int(art["product_type_name"].nunique()), "Số product_type_name phân biệt")
put("articles_index_groups", int(art["index_group_name"].nunique()), "Số index_group_name phân biệt")
put("articles_departments", int(art["department_name"].nunique()), "Số department_name phân biệt")
put("articles_detail_desc_missing_pct", float(art["detail_desc"].isna().mean() * 100), "% sản phẩm thiếu detail_desc")
S["articles_by_product_group_top10"] = art["product_group_name"].value_counts().head(10).to_dict()

# ---------------------------------------------------------------- customers
cus = pd.read_csv(D / "customers.csv")
put("customers_rows", int(len(cus)), "Số dòng customers.csv")
put("customers_columns", int(cus.shape[1]), "Số cột customers.csv")
S["customers_column_names"] = list(cus.columns)
age = cus["age"]
put("age_missing_pct", float(age.isna().mean() * 100), "% khách thiếu tuổi")
put("age_mean", float(age.mean()), "Tuổi trung bình (bỏ giá trị thiếu)")
put("age_median", float(age.median()), "Trung vị tuổi")
counts = age.dropna().astype(int).value_counts().sort_index()
young = counts[counts.index < 35]
old = counts[counts.index >= 35]
put("age_peak_young", int(young.idxmax()), "Tuổi có nhiều khách nhất trong nhóm < 35")
put("age_peak_old", int(old.idxmax()), "Tuổi có nhiều khách nhất trong nhóm >= 35")
put("age_peak_young_count", int(young.max()), "Số khách ở đỉnh tuổi trẻ")
put("age_peak_old_count", int(old.max()), "Số khách ở đỉnh tuổi lớn")
S["club_member_status"] = cus["club_member_status"].fillna("NaN").value_counts().to_dict()
cust_codes = pd.Categorical(cus["customer_id"])
del cus

# ---------------------------------------------------------------- transactions
tx = pd.read_csv(
    D / "transactions_train.csv",
    dtype={"t_dat": "category", "customer_id": "category", "article_id": np.int32,
           "price": np.float32, "sales_channel_id": np.int8},
)
tx["t_dat"] = pd.to_datetime(tx["t_dat"].astype(str))
n = len(tx)
put("tx_rows", int(n), "Số dòng transactions_train.csv")
put("tx_first_day", str(tx["t_dat"].min().date()), "Ngày đầu")
put("tx_last_day", str(tx["t_dat"].max().date()), "Ngày cuối")
put("tx_days", int(tx["t_dat"].nunique()), "Số ngày có giao dịch")
n_cust = int(tx["customer_id"].nunique())
n_art = int(tx["article_id"].nunique())
put("tx_customers", n_cust, "Số khách có ít nhất 1 giao dịch")
put("tx_customers_pct_of_all", n_cust / S["customers_rows"] * 100, "% khách trong customers.csv có giao dịch")
put("tx_articles", n_art, "Số sản phẩm được bán ít nhất 1 lần")
put("tx_articles_pct_of_all", n_art / S["articles_rows"] * 100, "% sản phẩm trong articles.csv được bán")
put("online_share_pct", float((tx["sales_channel_id"] == 2).mean() * 100), "% giao dịch sales_channel_id = 2")

per_cust = tx.groupby("customer_id", observed=True).size()
put("tx_per_customer_mean", float(per_cust.mean()), "Số giao dịch trung bình mỗi khách (khách có giao dịch)")
put("tx_per_customer_median", float(per_cust.median()), "Trung vị số giao dịch mỗi khách")
put("tx_per_customer_p90", float(per_cust.quantile(0.9)), "Phân vị 90 số giao dịch mỗi khách")

pairs = tx[["customer_id", "article_id"]].drop_duplicates()
n_pairs = len(pairs)
distinct_per_cust = pairs.groupby("customer_id", observed=True).size()
put("distinct_pairs", int(n_pairs), "Số cặp (khách, sản phẩm) phân biệt")
put("distinct_articles_per_customer_mean", float(distinct_per_cust.mean()), "Số sản phẩm phân biệt trung bình mỗi khách")
put("distinct_articles_per_customer_median", float(distinct_per_cust.median()), "Trung vị số sản phẩm phân biệt mỗi khách")
put("matrix_density_pct", n_pairs / (n_cust * S["articles_rows"]) * 100,
    "Mật độ ma trận khách×sản phẩm = cặp phân biệt / (khách có giao dịch × 105,542 sản phẩm), %")
put("avg_catalog_fraction_per_customer_pct", float(distinct_per_cust.mean()) / S["articles_rows"] * 100,
    "Tỉ lệ danh mục trung bình một khách từng mua = số sản phẩm phân biệt trung bình / 105,542, %")
del pairs, distinct_per_cust

price = tx["price"]
put("price_mean", float(price.mean()), "Giá chuẩn hóa trung bình (mọi giao dịch)")
put("price_median", float(price.median()), "Trung vị giá chuẩn hóa")
put("price_p5", float(price.quantile(0.05)), "Phân vị 5% giá")
put("price_p95", float(price.quantile(0.95)), "Phân vị 95% giá")
put("price_max", float(price.max()), "Giá lớn nhất")
put("price_skew", float(price.skew()), "Hệ số bất đối xứng (skewness) của giá")

pop = tx["article_id"].value_counts().to_numpy()   # giảm dần
cum = np.cumsum(pop) / pop.sum()
for q in (0.01, 0.1, 0.2):
    k = max(1, int(round(q * len(pop))))
    put(f"pareto_top{int(q*100)}pct_share", float(cum[k - 1] * 100),
        f"% lượt mua của {int(q*100)}% sản phẩm bán chạy nhất (trong các sản phẩm đã bán)")
put("articles_sold_lt10", int((pop < 10).sum()), "Số sản phẩm có < 10 lượt mua trong 2 năm")

# Tỉ trọng theo phân khúc / nhóm sản phẩm (toàn bộ 2 năm)
amap = art.set_index("article_id")
idx = tx["article_id"].map(amap["index_group_name"])
put_share = (idx.value_counts(normalize=True) * 100).round(2).to_dict()
put("index_group_share_pct", put_share, "% lượt mua theo index_group_name, toàn bộ giao dịch")
grp = tx["article_id"].map(amap["product_group_name"])
gshare = (grp.value_counts(normalize=True) * 100).round(2)
put("product_group_share_pct_top8", gshare.head(8).to_dict(), "% lượt mua theo product_group_name, toàn bộ giao dịch")
put("upper_lower_body_share_pct", float(gshare.get("Garment Upper body", 0) + gshare.get("Garment Lower body", 0)),
    "% lượt mua thuộc Garment Upper body + Garment Lower body")
del idx, grp

# Theo ngày
daily = tx.groupby("t_dat").size()
put("daily_mean", float(daily.mean()), "Số giao dịch trung bình mỗi ngày")
put("daily_median", float(daily.median()), "Trung vị số giao dịch mỗi ngày")
put("daily_max", int(daily.max()), "Ngày nhiều giao dịch nhất: số giao dịch")
put("daily_max_day", str(daily.idxmax().date()), "Ngày nhiều giao dịch nhất")
top5 = daily.sort_values(ascending=False).head(5)
S["daily_top5"] = {str(k.date()): int(v) for k, v in top5.items()}
bf = {}
for day in ("2018-11-23", "2019-11-29"):
    d = pd.Timestamp(day)
    base = daily[(daily.index >= d - pd.Timedelta(days=28)) & (daily.index < d)].mean()
    v = daily.get(d, np.nan)
    bf[day] = {"transactions": int(v), "baseline_28d_mean": float(base), "uplift_pct": float((v / base - 1) * 100)}
put("black_friday", bf, "Số giao dịch ngày Black Friday so với trung bình 28 ngày trước đó; uplift = (ngày/TB - 1)*100")
weekly = tx.set_index("t_dat").resample("W")["article_id"].size()
put("weekly_mean", float(weekly.mean()), "Số giao dịch trung bình mỗi tuần")

# Suy giảm mùa vụ: top 10% sản phẩm theo lượt bán tháng 7/2020 → lượt bán 2 tuần cuối 9/2020 so với 2 tuần đầu 7/2020
jul = tx[(tx["t_dat"] >= "2020-07-01") & (tx["t_dat"] < "2020-08-01")]
jc = jul["article_id"].value_counts()
top_jul = jc.head(max(1, int(len(jc) * 0.1))).index
w1 = tx[(tx["t_dat"] >= "2020-07-01") & (tx["t_dat"] < "2020-07-15") & tx["article_id"].isin(top_jul)].shape[0]
w2 = tx[(tx["t_dat"] >= "2020-09-09") & (tx["t_dat"] <= "2020-09-22") & tx["article_id"].isin(top_jul)].shape[0]
put("seasonal_top_decile_july_articles", int(len(top_jul)), "Số sản phẩm thuộc top 10% bán chạy tháng 7/2020")
put("seasonal_decline_pct", float((1 - w2 / w1) * 100),
    "Mức giảm tổng lượt bán của nhóm top 10% tháng 7/2020: 09–22/09/2020 so với 01–14/07/2020, %")

# Tuần cuối (tuần test) — để đối chiếu với pipeline
last = tx[tx["t_dat"] >= "2020-09-16"]
put("last_week_transactions", int(len(last)), "Số giao dịch 16–22/09/2020")
put("last_week_customers", int(last["customer_id"].nunique()), "Số khách mua 16–22/09/2020")

S["_defs"] = DEFS
(OUT / "dataset_stats.json").write_text(json.dumps(S, ensure_ascii=False, indent=2, default=str), encoding="utf-8")
print(json.dumps({k: v for k, v in S.items() if k != "_defs"}, ensure_ascii=False, indent=1, default=str))
