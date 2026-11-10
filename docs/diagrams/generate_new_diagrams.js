const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const DIAGRAMS_DIR = path.join(__dirname);
const ASSETS_DIR = path.join('D:', 'HTTM', 'docs', 'report_assets');
const roughJsCode = fs.readFileSync(path.join(DIAGRAMS_DIR, 'node_modules', 'roughjs', 'bundled', 'rough.js'), 'utf8');

function buildDiagramHtml(title, subtitle, badgeText, drawFunctionBody, width = 1720, height = 1160) {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${title}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800;900&family=JetBrains+Mono:wght@400;600;700&display=swap');
    body {
      margin: 0;
      padding: 24px;
      background: #f8fafc;
      font-family: 'Nunito', 'Segoe UI', Arial, sans-serif;
      color: #0f172a;
    }
    .header-box {
      margin-bottom: 16px;
      border-bottom: 2px dashed #cbd5e1;
      padding-bottom: 12px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
    }
    .main-title {
      font-size: 24px;
      font-weight: 900;
      color: #0f172a;
      margin: 0;
      letter-spacing: -0.3px;
    }
    .subtitle {
      font-size: 13.5px;
      color: #64748b;
      margin-top: 4px;
      font-weight: 600;
    }
    .badge {
      background: #e7f5ff;
      color: #1971c2;
      border: 1.5px solid #1971c2;
      border-radius: 20px;
      padding: 5px 14px;
      font-size: 11.5px;
      font-weight: 800;
      box-shadow: 0 2px 6px rgba(25, 113, 194, 0.12);
    }
    canvas {
      display: block;
      background: #ffffff;
      box-shadow: 0 8px 30px rgba(0,0,0,0.06);
      border-radius: 12px;
      border: 1px solid #e2e8f0;
    }
  </style>
</head>
<body>
  <div class="header-box">
    <div>
      <h1 class="main-title">${title}</h1>
      <div class="subtitle">${subtitle}</div>
    </div>
    <div class="badge">${badgeText}</div>
  </div>
  <canvas id="canvas" width="${width}" height="${height}"></canvas>

  <script>
    ${roughJsCode}
  </script>
  <script>
    (function() {
      const canvas = document.getElementById('canvas');
      const ctx = canvas.getContext('2d');
      const rc = rough.canvas(canvas);

      // Core Helper: Draw Sleek Table Card (ERD)
      function drawErdTable(x, y, w, h, tableName, domainTitle, columns, headerBg = '#1971c2') {
        // Table container
        rc.rectangle(x, y, w, h, {
          stroke: headerBg,
          fill: '#ffffff',
          fillStyle: 'solid',
          roughness: 0.6,
          strokeWidth: 1.8
        });

        // Header Background
        ctx.fillStyle = headerBg;
        ctx.beginPath();
        ctx.roundRect(x, y, w, 32, [6, 6, 0, 0]);
        ctx.fill();

        // Header Text: Table Name
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 13.5px "Nunito", Arial, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(tableName, x + 12, y + 21);

        // Header Domain Tag
        ctx.font = 'bold 10px "Nunito", Arial, sans-serif';
        const tagW = ctx.measureText(domainTitle).width + 12;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.beginPath();
        ctx.roundRect(x + w - tagW - 8, y + 7, tagW, 18, 9);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.fillText(domainTitle, x + w - tagW / 2 - 8, y + 20);

        // Render Columns
        const startY = y + 48;
        const lineH = 22;

        columns.forEach((col, idx) => {
          const curY = startY + idx * lineH;

          // Alternate row highlight
          if (idx % 2 === 1) {
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(x + 2, curY - 14, w - 4, lineH);
          }

          // Key badge (PK / FK)
          if (col.key === 'PK') {
            ctx.fillStyle = '#d97706';
            ctx.beginPath();
            ctx.roundRect(x + 10, curY - 10, 24, 14, 3);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 9px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText('PK', x + 22, curY + 1);
          } else if (col.key === 'FK') {
            ctx.fillStyle = '#0284c7';
            ctx.beginPath();
            ctx.roundRect(x + 10, curY - 10, 24, 14, 3);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 9px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText('FK', x + 22, curY + 1);
          } else if (col.key === 'PK,FK') {
            ctx.fillStyle = '#7c3aed';
            ctx.beginPath();
            ctx.roundRect(x + 6, curY - 10, 32, 14, 3);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 8px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText('PK,FK', x + 22, curY + 1);
          } else {
            // Null dot
            ctx.fillStyle = '#cbd5e1';
            ctx.beginPath();
            ctx.arc(x + 22, curY - 3, 2.5, 0, Math.PI * 2);
            ctx.fill();
          }

          // Column Name
          ctx.textAlign = 'left';
          ctx.fillStyle = (col.key && col.key.includes('PK')) ? '#0f172a' : '#334155';
          ctx.font = (col.key && col.key.includes('PK')) ? 'bold 11px "JetBrains Mono", monospace' : 'normal 11px "JetBrains Mono", monospace';
          ctx.fillText(col.name, x + 44, curY + 1);

          // Data Type
          ctx.textAlign = 'right';
          ctx.fillStyle = '#64748b';
          ctx.font = 'normal 10.5px "Nunito", Arial, sans-serif';
          ctx.fillText(col.type, x + w - 10, curY + 1);
        });
      }

      // Draw Connection with Cardinality & Badges
      function drawErdRelationship(points, textLabel, cardFrom = '1', cardTo = 'N', color = '#475569') {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.8;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        // Draw multi-segment orthogonal line
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) {
          ctx.lineTo(points[i].x, points[i].y);
        }
        ctx.stroke();

        // Draw "1" cardinality circle/badge at start
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(points[0].x, points[0].y, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.font = 'bold 10px "Nunito", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(cardFrom, points[0].x, points[0].y + 3.5);

        // Draw arrow / crow's foot / badge at end
        const lastP = points[points.length - 1];
        const prevP = points[points.length - 2];
        const angle = Math.atan2(lastP.y - prevP.y, lastP.x - prevP.x);

        // Draw cardinality badge at target
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(lastP.x, lastP.y, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.font = 'bold 10px "Nunito", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(cardTo, lastP.x, lastP.y + 3.5);

        // Optional relationship pill on midpoint
        if (textLabel) {
          const midIdx = Math.floor(points.length / 2);
          const midX = (points[midIdx - 1].x + points[midIdx].x) / 2;
          const midY = (points[midIdx - 1].y + points[midIdx].y) / 2;

          ctx.font = 'bold 9.5px "Nunito", Arial, sans-serif';
          const w = ctx.measureText(textLabel).width + 12;
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(midX - w / 2, midY - 9, w, 18, 4);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = color;
          ctx.textAlign = 'center';
          ctx.fillText(textLabel, midX, midY + 3);
        }

        ctx.restore();
      }

      // Helper for Sleek Arrows
      function drawSleekArrow(x1, y1, x2, y2, color = '#2b8a3e', options = {}) {
        const angle = Math.atan2(y2 - y1, x2 - x1);
        const headLen = options.headLen || 11;
        const lineWidth = options.lineWidth || 2;

        ctx.save();
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = lineWidth;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2 - (headLen * 0.4) * Math.cos(angle), y2 - (headLen * 0.4) * Math.sin(angle));
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(x2, y2);
        const spread = Math.PI / 6.5;
        ctx.lineTo(x2 - headLen * Math.cos(angle - spread), y2 - headLen * Math.sin(angle - spread));
        ctx.lineTo(x2 - (headLen * 0.72) * Math.cos(angle), y2 - (headLen * 0.72) * Math.sin(angle));
        ctx.lineTo(x2 - headLen * Math.cos(angle + spread), y2 - headLen * Math.sin(angle + spread));
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      function drawPillBadge(x, y, text1, text2, color = '#1971c2') {
        ctx.font = 'bold 11px "Nunito", Arial, sans-serif';
        const w1 = ctx.measureText(text1).width;
        ctx.font = 'normal 10px "Nunito", Arial, sans-serif';
        const w2 = text2 ? ctx.measureText(text2).width : 0;
        const boxW = Math.max(w1, w2) + 24;
        const boxH = text2 ? 34 : 22;

        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(x - boxW / 2, y - boxH / 2, boxW, boxH, 6);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        if (text2) {
          ctx.fillStyle = color;
          ctx.font = 'bold 11px "Nunito", Arial, sans-serif';
          ctx.fillText(text1, x, y - 2);
          ctx.fillStyle = '#64748b';
          ctx.font = 'normal 10px "Nunito", Arial, sans-serif';
          ctx.fillText(text2, x, y + 11);
        } else {
          ctx.fillStyle = color;
          ctx.font = 'bold 11px "Nunito", Arial, sans-serif';
          ctx.fillText(text1, x, y + 4);
        }
      }

      function drawBadgeArrow(x1, y1, x2, y2, text1, text2, color = '#1971c2', options = {}) {
        const midX = (x1 + x2) / 2;
        const midY = (y1 + y2) / 2;
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        drawSleekArrow(x1, y1, x2, y2, color, options);
        drawPillBadge(midX, midY, text1, text2, color);
      }

      function drawSelfLoop(lifelineX, yTop, yBottom, text1, text2, color = '#2f9e44') {
        const leadIn = 25;
        const boxW = 180;
        const loopRight = lifelineX + leadIn + boxW + 20;
        const radius = 10;
        const headLen = 11;

        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(lifelineX, yTop);
        ctx.lineTo(lifelineX + leadIn, yTop);
        ctx.stroke();

        drawPillBadge(lifelineX + leadIn + boxW / 2, yTop, text1, text2, color);

        ctx.beginPath();
        ctx.moveTo(lifelineX + leadIn + boxW, yTop);
        ctx.lineTo(loopRight - radius, yTop);
        ctx.arcTo(loopRight, yTop, loopRight, yTop + radius, radius);
        ctx.lineTo(loopRight, yBottom - radius);
        ctx.arcTo(loopRight, yBottom, loopRight - radius, yBottom, radius);
        ctx.lineTo(lifelineX + headLen * 0.4, yBottom);
        ctx.stroke();

        ctx.beginPath();
        ctx.fillStyle = color;
        ctx.moveTo(lifelineX, yBottom);
        ctx.lineTo(lifelineX + headLen, yBottom - 5);
        ctx.lineTo(lifelineX + headLen * 0.72, yBottom);
        ctx.lineTo(lifelineX + headLen, yBottom + 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      ${drawFunctionBody}
    })();
  </script>
</body>
</html>`;
}

// -----------------------------------------------------------------------------
// DIAGRAM 5: ERD Database Schema (English)
// -----------------------------------------------------------------------------
const drawDiagram5ErdEN = `
  // Domain Group 1: Identity & Authentication (Left Zone)
  rc.rectangle(35, 30, 340, 780, {
    stroke: '#1971c2', fill: '#f0f7ff', fillStyle: 'solid', roughness: 0.6, strokeWidth: 1.5
  });
  ctx.fillStyle = '#1971c2';
  ctx.font = 'bold 13px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText("DOMAIN 1: USER IDENTITY & RBAC ACCESS", 50, 56);

  // Domain Group 2: E-Commerce Catalog & Transactions (Center Zone)
  rc.rectangle(405, 30, 770, 780, {
    stroke: '#2f9e44', fill: '#f0fdf4', fillStyle: 'solid', roughness: 0.6, strokeWidth: 1.5
  });
  ctx.fillStyle = '#2f9e44';
  ctx.fillText("DOMAIN 2: E-COMMERCE CATALOG, CARTS & ORDERS", 420, 56);

  // Domain Group 3: Machine Learning & Recommendations (Right Zone)
  rc.rectangle(1205, 30, 480, 780, {
    stroke: '#7950f2', fill: '#faf5ff', fillStyle: 'solid', roughness: 0.6, strokeWidth: 1.5
  });
  ctx.fillStyle = '#7950f2';
  ctx.fillText("DOMAIN 3: MACHINE LEARNING & RECS", 1220, 56);

  // Table 1: roles
  drawErdTable(55, 80, 300, 150, "roles", "Identity", [
    { key: 'PK', name: 'id', type: 'INT (1..3)' },
    { key: '', name: 'role_name', type: 'VARCHAR(32) UNIQUE' },
    { key: '', name: 'description', type: 'VARCHAR(128)' },
    { key: '', name: 'created_at', type: 'TIMESTAMP' }
  ], '#1971c2');

  // Table 2: users
  drawErdTable(55, 270, 300, 220, "users", "Auth Core", [
    { key: 'PK', name: 'id', type: 'UUID / CHAR(36)' },
    { key: '', name: 'username', type: 'VARCHAR(64) UNIQUE' },
    { key: '', name: 'email', type: 'VARCHAR(128) UNIQUE' },
    { key: '', name: 'password_hash', type: 'VARCHAR(255)' },
    { key: 'FK', name: 'role_id', type: 'INT -> roles.id' },
    { key: '', name: 'is_active', type: 'BOOLEAN' },
    { key: '', name: 'created_at', type: 'TIMESTAMP' }
  ], '#1971c2');

  // Table 3: user_customer_link
  drawErdTable(55, 530, 300, 160, "user_customer_link", "Kaggle Bridge", [
    { key: 'PK,FK', name: 'user_id', type: 'CHAR(36) -> users' },
    { key: '', name: 'customer_id', type: 'CHAR(64) HEX INDEX' },
    { key: '', name: 'linked_at', type: 'TIMESTAMP' }
  ], '#1971c2');

  // Table 4: products
  drawErdTable(425, 80, 350, 240, "products", "Catalog Core", [
    { key: 'PK', name: 'id', type: 'UUID / CHAR(36)' },
    { key: '', name: 'article_id', type: 'CHAR(10) UNIQUE' },
    { key: '', name: 'product_code', type: 'CHAR(7) INDEX' },
    { key: '', name: 'prod_name', type: 'VARCHAR(255)' },
    { key: '', name: 'product_group', type: 'VARCHAR(100)' },
    { key: '', name: 'price', type: 'FLOAT (VND)' },
    { key: '', name: 'image_url', type: 'VARCHAR(500)' },
    { key: '', name: 'is_active', type: 'BOOLEAN' }
  ], '#2f9e44');

  // Table 5: orders
  drawErdTable(815, 80, 340, 210, "orders", "Transactions", [
    { key: 'PK', name: 'id', type: 'UUID / CHAR(36)' },
    { key: 'FK', name: 'user_id', type: 'CHAR(36) -> users' },
    { key: '', name: 'total_amount', type: 'FLOAT (VND)' },
    { key: '', name: 'status', type: 'INT (1=Pend,2=Paid)' },
    { key: '', name: 'created_at', type: 'TIMESTAMP' }
  ], '#2f9e44');

  // Table 6: order_items
  drawErdTable(815, 330, 340, 190, "order_items", "Order Lines", [
    { key: 'PK', name: 'id', type: 'INT AUTO_INC' },
    { key: 'FK', name: 'order_id', type: 'CHAR(36) -> orders' },
    { key: 'FK', name: 'product_id', type: 'CHAR(36) -> products' },
    { key: '', name: 'quantity', type: 'INT (>0)' },
    { key: '', name: 'unit_price', type: 'FLOAT (VND)' }
  ], '#2f9e44');

  // Table 7: cart_items
  drawErdTable(425, 360, 350, 170, "cart_items", "Buyer Basket", [
    { key: 'PK', name: 'id', type: 'INT AUTO_INC' },
    { key: 'FK', name: 'user_id', type: 'CHAR(36) -> users' },
    { key: 'FK', name: 'product_id', type: 'CHAR(36) -> products' },
    { key: '', name: 'quantity', type: 'INT' },
    { key: '', name: 'updated_at', type: 'TIMESTAMP' }
  ], '#2f9e44');

  // Table 8: feedbacks
  drawErdTable(425, 570, 350, 210, "feedbacks", "Satisfaction", [
    { key: 'PK', name: 'id', type: 'UUID / CHAR(36)' },
    { key: 'FK', name: 'user_id', type: 'CHAR(36) -> users' },
    { key: 'FK', name: 'product_id', type: 'CHAR(36) -> products' },
    { key: '', name: 'rank', type: 'INT (1..5 STARS)' },
    { key: '', name: 'comment', type: 'TEXT' },
    { key: '', name: 'created_at', type: 'TIMESTAMP' }
  ], '#2f9e44');

  // Table 9: model_versions
  drawErdTable(1225, 80, 440, 220, "model_versions", "ML Audit Hub", [
    { key: 'PK', name: 'id', type: 'INT AUTO_INC' },
    { key: '', name: 'version_name', type: 'VARCHAR(64)' },
    { key: '', name: 'run_id', type: 'VARCHAR(64) UNIQUE' },
    { key: '', name: 'map12', type: 'FLOAT (e.g. 0.02428)' },
    { key: '', name: 'ndcg12', type: 'FLOAT' },
    { key: '', name: 'is_active', type: 'BOOLEAN' },
    { key: '', name: 'trained_at', type: 'TIMESTAMP' }
  ], '#7950f2');

  // Table 10: user_recommendations
  drawErdTable(1225, 350, 440, 230, "user_recommendations", "Batch Predictions", [
    { key: 'PK', name: 'id', type: 'INT AUTO_INC' },
    { key: 'FK', name: 'user_id', type: 'CHAR(36) -> users' },
    { key: 'FK', name: 'product_id', type: 'CHAR(36) -> products' },
    { key: 'FK', name: 'version_id', type: 'INT -> model_versions' },
    { key: '', name: 'score', type: 'FLOAT (RF p_hat)' },
    { key: '', name: 'rank', type: 'INT (1..50)' },
    { key: '', name: 'generated_at', type: 'TIMESTAMP' }
  ], '#7950f2');

  // -------------------------------------------------------------
  // Relationships & Connections (Orthogonal Clear Lines)
  // -------------------------------------------------------------
  // 1. roles -> users (1:N)
  drawErdRelationship([
    { x: 205, y: 230 },
    { x: 205, y: 270 }
  ], 'has_role', '1', 'N', '#1971c2');

  // 2. users -> user_customer_link (1:1)
  drawErdRelationship([
    { x: 205, y: 490 },
    { x: 205, y: 530 }
  ], 'maps_to_hex', '1', '1', '#1971c2');

  // 3. users -> orders (1:N)
  drawErdRelationship([
    { x: 355, y: 310 },
    { x: 385, y: 310 },
    { x: 385, y: 140 },
    { x: 815, y: 140 }
  ], 'places_order', '1', 'N', '#1971c2');

  // 4. orders -> order_items (1:N)
  drawErdRelationship([
    { x: 985, y: 290 },
    { x: 985, y: 330 }
  ], 'contains', '1', 'N', '#2f9e44');

  // 5. products -> order_items (1:N)
  drawErdRelationship([
    { x: 775, y: 200 },
    { x: 795, y: 200 },
    { x: 795, y: 420 },
    { x: 815, y: 420 }
  ], 'line_item', '1', 'N', '#2f9e44');

  // 6. users -> cart_items (1:N)
  drawErdRelationship([
    { x: 355, y: 410 },
    { x: 425, y: 410 }
  ], 'owns_cart', '1', 'N', '#1971c2');

  // 7. products -> cart_items (1:N)
  drawErdRelationship([
    { x: 600, y: 320 },
    { x: 600, y: 360 }
  ], 'in_basket', '1', 'N', '#2f9e44');

  // 8. users -> feedbacks (1:N)
  drawErdRelationship([
    { x: 355, y: 450 },
    { x: 390, y: 450 },
    { x: 390, y: 640 },
    { x: 425, y: 640 }
  ], 'rates', '1', 'N', '#1971c2');

  // 9. products -> feedbacks (1:N)
  drawErdRelationship([
    { x: 775, y: 240 },
    { x: 795, y: 240 },
    { x: 795, y: 680 },
    { x: 775, y: 680 }
  ], 'rated_item', '1', 'N', '#2f9e44');

  // 10. model_versions -> user_recommendations (1:N)
  drawErdRelationship([
    { x: 1445, y: 300 },
    { x: 1445, y: 350 }
  ], 'produces', '1', 'N', '#7950f2');

  // 11. products -> user_recommendations (1:N)
  drawErdRelationship([
    { x: 775, y: 160 },
    { x: 1190, y: 160 },
    { x: 1190, y: 440 },
    { x: 1225, y: 440 }
  ], 'recommended_item', '1', 'N', '#2f9e44');

  // 12. users -> user_recommendations (1:N)
  drawErdRelationship([
    { x: 355, y: 350 },
    { x: 375, y: 350 },
    { x: 375, y: 20 },
    { x: 1210, y: 20 },
    { x: 1210, y: 390 },
    { x: 1225, y: 390 }
  ], 'target_user', '1', 'N', '#1971c2');

  // -------------------------------------------------------------
  // Legend & Architectural Standard Footer
  // -------------------------------------------------------------
  rc.rectangle(35, 830, 1650, 80, {
    stroke: '#cbd5e1', fill: '#ffffff', fillStyle: 'solid', roughness: 0.6, strokeWidth: 1.5
  });

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 12.5px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText("ERD ARCHITECTURE LEGEND & INTEGRITY CONSTRAINTS:", 55, 856);

  // PK badge pill
  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.roundRect(55, 868, 28, 16, 4);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 9.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText("PK", 69, 880);
  ctx.fillStyle = '#334155';
  ctx.font = 'normal 11.5px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText("Primary Key (Immutable UUID / Auto INT)", 90, 880);

  // FK badge pill
  ctx.fillStyle = '#0284c7';
  ctx.beginPath();
  ctx.roundRect(345, 868, 28, 16, 4);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 9.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText("FK", 359, 880);
  ctx.fillStyle = '#334155';
  ctx.font = 'normal 11.5px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText("Foreign Key (Strict Referencing & ON DELETE RESTRICT)", 380, 880);

  // 1:N badge
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(710, 876, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#475569';
  ctx.font = 'bold 10px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText("1", 710, 879.5);
  ctx.beginPath();
  ctx.arc(736, 876, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#475569';
  ctx.fillText("N", 736, 879.5);
  ctx.fillStyle = '#334155';
  ctx.font = 'normal 11.5px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText("One-to-Many Relationship", 754, 880);

  // 1:1 badge
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(930, 876, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#475569';
  ctx.font = 'bold 10px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText("1", 930, 879.5);
  ctx.beginPath();
  ctx.arc(956, 876, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#475569';
  ctx.fillText("1", 956, 879.5);
  ctx.fillStyle = '#334155';
  ctx.font = 'normal 11.5px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText("One-to-One Hash Bridge", 974, 880);

  // Normalization badge
  ctx.fillStyle = '#2f9e44';
  ctx.font = 'bold 11.5px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText("3NF COMPLIANCE: 0 Anomalies • High-Throughput Indexing • Kaggle 31.78M Scale Ready", 1665, 880);
`;

// -----------------------------------------------------------------------------
// DIAGRAM 5 VI: ERD Database Schema (Vietnamese)
// -----------------------------------------------------------------------------
const drawDiagram5ErdVI = `
  // Nhom 1: Xac thuc & Phan quyen (Identity)
  rc.rectangle(35, 30, 340, 780, {
    stroke: '#1971c2', fill: '#f0f7ff', fillStyle: 'solid', roughness: 0.6, strokeWidth: 1.5
  });
  ctx.fillStyle = '#1971c2';
  ctx.font = 'bold 13px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText("PHAN HE 1: DINH DANH NGUOI DUNG & PHAN QUYEN RBAC", 50, 56);

  // Nhom 2: San pham & Giao dich E-Commerce
  rc.rectangle(405, 30, 770, 780, {
    stroke: '#2f9e44', fill: '#f0fdf4', fillStyle: 'solid', roughness: 0.6, strokeWidth: 1.5
  });
  ctx.fillStyle = '#2f9e44';
  ctx.fillText("PHAN HE 2: DANH MUC SAN PHAM, GIO HANG & DON HANG", 420, 56);

  // Nhom 3: Mo hinh Machine Learning & Goi y
  rc.rectangle(1205, 30, 480, 780, {
    stroke: '#7950f2', fill: '#faf5ff', fillStyle: 'solid', roughness: 0.6, strokeWidth: 1.5
  });
  ctx.fillStyle = '#7950f2';
  ctx.fillText("PHAN HE 3: MO HINH AI & BANG GOI Y", 1220, 56);

  // Table 1: roles
  drawErdTable(55, 80, 300, 150, "roles", "Phan quyen", [
    { key: 'PK', name: 'id', type: 'INT (1=Buyer,2=DS,3=Admin)' },
    { key: '', name: 'role_name', type: 'VARCHAR(32) DUY NHAT' },
    { key: '', name: 'description', type: 'VARCHAR(128) Mo ta' },
    { key: '', name: 'created_at', type: 'TIMESTAMP Ngay tao' }
  ], '#1971c2');

  // Table 2: users
  drawErdTable(55, 270, 300, 220, "users", "Tai khoan", [
    { key: 'PK', name: 'id', type: 'UUID / CHAR(36)' },
    { key: '', name: 'username', type: 'VARCHAR(64) DUY NHAT' },
    { key: '', name: 'email', type: 'VARCHAR(128) DUY NHAT' },
    { key: '', name: 'password_hash', type: 'VARCHAR(255) Bcrypt' },
    { key: 'FK', name: 'role_id', type: 'INT -> roles.id' },
    { key: '', name: 'is_active', type: 'BOOLEAN Trang thai' },
    { key: '', name: 'created_at', type: 'TIMESTAMP Ngay tao' }
  ], '#1971c2');

  // Table 3: user_customer_link
  drawErdTable(55, 530, 300, 160, "user_customer_link", "Cau noi Kaggle", [
    { key: 'PK,FK', name: 'user_id', type: 'CHAR(36) -> users' },
    { key: '', name: 'customer_id', type: 'CHAR(64) HEX H&M' },
    { key: '', name: 'linked_at', type: 'TIMESTAMP Lien ket' }
  ], '#1971c2');

  // Table 4: products
  drawErdTable(425, 80, 350, 240, "products", "San pham H&M", [
    { key: 'PK', name: 'id', type: 'UUID / CHAR(36)' },
    { key: '', name: 'article_id', type: 'CHAR(10) DUY NHAT' },
    { key: '', name: 'product_code', type: 'CHAR(7) INDEX Mau' },
    { key: '', name: 'prod_name', type: 'VARCHAR(255) Ten SP' },
    { key: '', name: 'product_group', type: 'VARCHAR(100) Nhom' },
    { key: '', name: 'price', type: 'FLOAT Gia ban (VND)' },
    { key: '', name: 'image_url', type: 'VARCHAR(500) Anh SP' },
    { key: '', name: 'is_active', type: 'BOOLEAN Con hang' }
  ], '#2f9e44');

  // Table 5: orders
  drawErdTable(815, 80, 340, 210, "orders", "Don dat hang", [
    { key: 'PK', name: 'id', type: 'UUID / CHAR(36)' },
    { key: 'FK', name: 'user_id', type: 'CHAR(36) -> users' },
    { key: '', name: 'total_amount', type: 'FLOAT Tong tien VND' },
    { key: '', name: 'status', type: 'INT (1=Cho, 2=Da mua)' },
    { key: '', name: 'created_at', type: 'TIMESTAMP Ngay mua' }
  ], '#2f9e44');

  // Table 6: order_items
  drawErdTable(815, 330, 340, 190, "order_items", "Chi tiet don", [
    { key: 'PK', name: 'id', type: 'INT AUTO_INC' },
    { key: 'FK', name: 'order_id', type: 'CHAR(36) -> orders' },
    { key: 'FK', name: 'product_id', type: 'CHAR(36) -> products' },
    { key: '', name: 'quantity', type: 'INT So luong (>0)' },
    { key: '', name: 'unit_price', type: 'FLOAT Don gia VND' }
  ], '#2f9e44');

  // Table 7: cart_items
  drawErdTable(425, 360, 350, 170, "cart_items", "Gio hang", [
    { key: 'PK', name: 'id', type: 'INT AUTO_INC' },
    { key: 'FK', name: 'user_id', type: 'CHAR(36) -> users' },
    { key: 'FK', name: 'product_id', type: 'CHAR(36) -> products' },
    { key: '', name: 'quantity', type: 'INT So luong' },
    { key: '', name: 'updated_at', type: 'TIMESTAMP Cap nhat' }
  ], '#2f9e44');

  // Table 8: feedbacks
  drawErdTable(425, 570, 350, 210, "feedbacks", "Danh gia sao", [
    { key: 'PK', name: 'id', type: 'UUID / CHAR(36)' },
    { key: 'FK', name: 'user_id', type: 'CHAR(36) -> users' },
    { key: 'FK', name: 'product_id', type: 'CHAR(36) -> products' },
    { key: '', name: 'rank', type: 'INT (1..5 SAO)' },
    { key: '', name: 'comment', type: 'TEXT Nhan xet' },
    { key: '', name: 'created_at', type: 'TIMESTAMP Ngay gui' }
  ], '#2f9e44');

  // Table 9: model_versions
  drawErdTable(1225, 80, 440, 220, "model_versions", "Phien ban AI", [
    { key: 'PK', name: 'id', type: 'INT AUTO_INC' },
    { key: '', name: 'version_name', type: 'VARCHAR(64) Ten PB' },
    { key: '', name: 'run_id', type: 'VARCHAR(64) DUY NHAT' },
    { key: '', name: 'map12', type: 'FLOAT (VD: 0.02428)' },
    { key: '', name: 'ndcg12', type: 'FLOAT Chi so NDCG' },
    { key: '', name: 'is_active', type: 'BOOLEAN Dang ap dung' },
    { key: '', name: 'trained_at', type: 'TIMESTAMP Ngay train' }
  ], '#7950f2');

  // Table 10: user_recommendations
  drawErdTable(1225, 350, 440, 230, "user_recommendations", "Bang goi y", [
    { key: 'PK', name: 'id', type: 'INT AUTO_INC' },
    { key: 'FK', name: 'user_id', type: 'CHAR(36) -> users' },
    { key: 'FK', name: 'product_id', type: 'CHAR(36) -> products' },
    { key: 'FK', name: 'version_id', type: 'INT -> model_versions' },
    { key: '', name: 'score', type: 'FLOAT Xac suat RF p_hat' },
    { key: '', name: 'rank', type: 'INT Thu hang (1..50)' },
    { key: '', name: 'generated_at', type: 'TIMESTAMP Ngay tao' }
  ], '#7950f2');

  // Relationships
  drawErdRelationship([{ x: 205, y: 230 }, { x: 205, y: 270 }], 'co_vai_tro', '1', 'N', '#1971c2');
  drawErdRelationship([{ x: 205, y: 490 }, { x: 205, y: 530 }], 'anh_xa_hex', '1', '1', '#1971c2');
  drawErdRelationship([{ x: 355, y: 310 }, { x: 385, y: 310 }, { x: 385, y: 140 }, { x: 815, y: 140 }], 'dat_hang', '1', 'N', '#1971c2');
  drawErdRelationship([{ x: 985, y: 290 }, { x: 985, y: 330 }], 'gom_mon', '1', 'N', '#2f9e44');
  drawErdRelationship([{ x: 775, y: 200 }, { x: 795, y: 200 }, { x: 795, y: 420 }, { x: 815, y: 420 }], 'chi_tiet_sp', '1', 'N', '#2f9e44');
  drawErdRelationship([{ x: 355, y: 410 }, { x: 425, y: 410 }], 'chu_gio', '1', 'N', '#1971c2');
  drawErdRelationship([{ x: 600, y: 320 }, { x: 600, y: 360 }], 'trong_gio', '1', 'N', '#2f9e44');
  drawErdRelationship([{ x: 355, y: 450 }, { x: 390, y: 450 }, { x: 390, y: 640 }, { x: 425, y: 640 }], 'danh_gia', '1', 'N', '#1971c2');
  drawErdRelationship([{ x: 775, y: 240 }, { x: 795, y: 240 }, { x: 795, y: 680 }, { x: 775, y: 680 }], 'sp_duoc_danh_gia', '1', 'N', '#2f9e44');
  drawErdRelationship([{ x: 1445, y: 300 }, { x: 1445, y: 350 }], 'sinh_ra_boi', '1', 'N', '#7950f2');
  drawErdRelationship([{ x: 775, y: 160 }, { x: 1190, y: 160 }, { x: 1190, y: 440 }, { x: 1225, y: 440 }], 'san_pham_goi_y', '1', 'N', '#2f9e44');
  drawErdRelationship([{ x: 355, y: 350 }, { x: 375, y: 350 }, { x: 375, y: 20 }, { x: 1210, y: 20 }, { x: 1210, y: 390 }, { x: 1225, y: 390 }], 'khach_nhan_goi_y', '1', 'N', '#1971c2');

  // Legend VI
  rc.rectangle(35, 830, 1650, 80, {
    stroke: '#cbd5e1', fill: '#ffffff', fillStyle: 'solid', roughness: 0.6, strokeWidth: 1.5
  });

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 12.5px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText("CHU THICH SO DO THUC THE QUAN HE (ERD) & RANG BUOC TOAN VEN:", 55, 856);

  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.roundRect(55, 868, 28, 16, 4);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 9.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText("PK", 69, 880);
  ctx.fillStyle = '#334155';
  ctx.font = 'normal 11.5px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText("Khoa Chinh (Primary Key - UUID / Auto Increment)", 90, 880);

  ctx.fillStyle = '#0284c7';
  ctx.beginPath();
  ctx.roundRect(390, 868, 28, 16, 4);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 9.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText("FK", 404, 880);
  ctx.fillStyle = '#334155';
  ctx.font = 'normal 11.5px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText("Khoa Ngoai (Foreign Key - Tham chieu chat che)", 425, 880);

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(710, 876, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#475569';
  ctx.font = 'bold 10px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText("1", 710, 879.5);
  ctx.beginPath();
  ctx.arc(736, 876, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#475569';
  ctx.fillText("N", 736, 879.5);
  ctx.fillStyle = '#334155';
  ctx.font = 'normal 11.5px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText("Quan he Mot-Nhieu (1:N)", 754, 880);

  ctx.fillStyle = '#2f9e44';
  ctx.font = 'bold 11.5px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText("CHUAN HOA 3NF: 0 Di thuong du lieu • Chi muc toi uu toc do • San sang cho 31.78M dong", 1665, 880);
`;

// -----------------------------------------------------------------------------
// DIAGRAM 6: Retraining Sequence Diagram (English)
// -----------------------------------------------------------------------------
const drawDiagram6SeqEN = `
  const actors = [
    { x: 120, name1: "Data Scientist", name2: "UI Console", color: "#1971c2" },
    { x: 450, name1: "FastAPI Gateway", name2: "/api/hm_ai", color: "#f76707" },
    { x: 800, name1: "Worker Thread", name2: "threading.Thread", color: "#2f9e44" },
    { x: 1170, name1: "Kaggle / Local", name2: "hub_pipeline.py", color: "#7950f2" },
    { x: 1530, name1: "PostgreSQL / DB", name2: "user_recommendations", color: "#1098ad" }
  ];

  // Draw Lifelines
  actors.forEach(a => {
    rc.rectangle(a.x - 75, 40, 150, 48, {
      stroke: a.color, fill: '#ffffff', fillStyle: 'solid', strokeWidth: 1.8, roughness: 0.6
    });
    ctx.fillStyle = a.color;
    ctx.font = 'bold 12.5px "Nunito", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(a.name1, a.x, 62);
    ctx.font = 'normal 10.5px "Nunito", Arial, sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.fillText(a.name2, a.x, 77);

    // Lifeline line
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(a.x, 90);
    ctx.lineTo(a.x, 830);
    ctx.stroke();
    ctx.setLineDash([]);
  });

  // Steps
  drawBadgeArrow(120, 125, 450, 125, "1. PUT /ai/config", "Set hyperparams: weeks=8, trees=200", "#1971c2");
  drawBadgeArrow(120, 195, 450, 195, "2. POST /ai/train", "Trigger asynchronous retraining", "#1971c2");

  drawSelfLoop(450, 245, 290, "3. Lock & Thread Guard", "Check is_running=false & lock state", "#f76707");

  drawBadgeArrow(450, 335, 800, 335, "4. Spawn Background Thread", "Detach from HTTP event loop", "#2f9e44");
  drawBadgeArrow(450, 405, 120, 405, "5. 202 Accepted Response", "run_id: run_2026..., status: started", "#1971c2");

  drawBadgeArrow(800, 465, 1170, 465, "6. Launch hub_pipeline.py", "Execute 6 stages on Kaggle dataset", "#7950f2");

  drawSelfLoop(1170, 520, 565, "7. Pipeline Stages 1 to 5", "Split -> Candidates -> Features -> Train -> Eval", "#7950f2");

  drawBadgeArrow(1170, 615, 800, 615, "8. Pipeline Done & Artifacts", "summary.json, recommendations.csv", "#7950f2");

  drawSelfLoop(800, 665, 710, "9. Baseline Check BL1 & BL2", "Ensure MAP@12 >= Max Baseline", "#2f9e44");

  drawBadgeArrow(800, 755, 1530, 755, "10. Upsert Top-50 Recs to DB", "Update user_recommendations & model_versions", "#1098ad");

  drawBadgeArrow(120, 810, 450, 810, "11. GET /ai/progress (Final)", "Poll result -> Status: 'written'", "#1971c2");

  // Summary box
  rc.rectangle(40, 850, 1640, 54, {
    stroke: '#1971c2', fill: '#f0f7ff', fillStyle: 'solid', strokeWidth: 1.5, roughness: 0.6
  });
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 12px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText("UC-05 ARCHITECTURAL ASYNC DECOUPLING: NON-BLOCKING UI • REPRODUCIBLE ML RUNS • STRICT BASELINE QUALITY GATE", 860, 872);
  ctx.font = 'normal 11px "Nunito", Arial, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText("Client unblocked in < 15ms | Automatic fallback preservation if MAP@12 degrades | Full audit logging in model_versions", 860, 892);
`;

// -----------------------------------------------------------------------------
// DIAGRAM 7: Temporal Split Architecture (English)
// -----------------------------------------------------------------------------
const drawDiagram7SplitEN = `
  // Background Box
  rc.rectangle(40, 40, 1640, 780, {
    stroke: '#1971c2', fill: '#ffffff', fillStyle: 'solid', strokeWidth: 1.8, roughness: 0.6
  });

  // Time Axis Header
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 14px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText("CHRONOLOGICAL TIMELINE: 2020-06-24  ────────>  2020-09-22 (H&M REAL TRANSACTION BENCHMARK)", 70, 75);

  // Time Axis Line
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(70, 100);
  ctx.lineTo(1630, 100);
  ctx.stroke();

  // Date Ticks on Timeline
  const ticks = [
    { x: 100, label: "2020-06-24", sub: "T_start (W-8)" },
    { x: 420, label: "2020-07-15", sub: "Val Feat Start" },
    { x: 550, label: "2020-07-22", sub: "Test Feat Start" },
    { x: 920, label: "2020-08-18", sub: "Cutoff T1" },
    { x: 1260, label: "2020-09-08", sub: "Cutoff T2" },
    { x: 1440, label: "2020-09-15", sub: "Cutoff T3" },
    { x: 1610, label: "2020-09-22", sub: "Test End" }
  ];

  ticks.forEach(t => {
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(t.x, 92);
    ctx.lineTo(t.x, 108);
    ctx.stroke();

    ctx.fillStyle = '#334155';
    ctx.font = 'bold 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(t.label, t.x, 122);
    ctx.font = 'normal 9.5px "Nunito", Arial, sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.fillText(t.sub, t.x, 134);
  });

  // Section 1: Train Split
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 13px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText("1. TRAINING DATASET WINDOWS (WEEKS 1, 2, 3)", 70, 175);

  // Feature Box 1
  rc.rectangle(100, 190, 820, 85, {
    stroke: '#1971c2', fill: '#f0f7ff', fillStyle: 'solid', strokeWidth: 1.6, roughness: 0.6
  });
  ctx.fillStyle = '#1971c2';
  ctx.font = 'bold 12px "Nunito", Arial, sans-serif';
  ctx.fillText("Feature Window: 8 Rolling Weeks [2020-06-24 to 2020-08-18]", 120, 215);
  ctx.font = 'normal 11px "Nunito", Arial, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText("Computes: User Recency, Frequency, Item Popularity & Co-purchases strictly prior to Cutoff T1", 120, 235);
  ctx.fillText("Zero Lookahead Guarantee: Transactions t >= 2020-08-19 are completely masked and inaccessible", 120, 252);

  // Red Barrier Line T1
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(920, 170);
  ctx.lineTo(920, 750);
  ctx.stroke();
  ctx.setLineDash([]);

  // Label Box 1
  rc.rectangle(940, 190, 320, 85, {
    stroke: '#2f9e44', fill: '#f0fdf4', fillStyle: 'solid', strokeWidth: 1.6, roughness: 0.6
  });
  ctx.fillStyle = '#2f9e44';
  ctx.font = 'bold 12px "Nunito", Arial, sans-serif';
  ctx.fillText("Training Target: 3 Label Weeks", 955, 215);
  ctx.font = 'normal 10.5px "Nunito", Arial, sans-serif';
  ctx.fillStyle = '#334155';
  ctx.fillText("[2020-08-19 to 2020-09-08]", 955, 235);
  ctx.fillText("Positive Labels: Y=1 (Purchased in 3 wks)", 955, 252);

  // Section 2: Validation Split
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 13px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText("2. VALIDATION DATASET WINDOW (HYPERPARAMETER TUNING & BASELINE AUDIT)", 70, 315);

  rc.rectangle(420, 330, 840, 85, {
    stroke: '#1971c2', fill: '#f0f7ff', fillStyle: 'solid', strokeWidth: 1.6, roughness: 0.6
  });
  ctx.fillStyle = '#1971c2';
  ctx.font = 'bold 12px "Nunito", Arial, sans-serif';
  ctx.fillText("Feature Window: 8 Rolling Weeks [2020-07-15 to 2020-09-08]", 440, 355);
  ctx.font = 'normal 11px "Nunito", Arial, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText("Shifted forward by 3 weeks to mirror real inference state on eve of Validation week", 440, 375);
  ctx.fillText("No Leakage from Validation period: All features freeze at Cutoff T2 (2020-09-08 23:59:59)", 440, 392);

  // Barrier T2
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(1260, 290);
  ctx.lineTo(1260, 750);
  ctx.stroke();
  ctx.setLineDash([]);

  rc.rectangle(1280, 330, 160, 85, {
    stroke: '#d97706', fill: '#fffbeb', fillStyle: 'solid', strokeWidth: 1.6, roughness: 0.6
  });
  ctx.fillStyle = '#d97706';
  ctx.font = 'bold 12px "Nunito", Arial, sans-serif';
  ctx.fillText("Val: 1 Week", 1295, 355);
  ctx.font = 'normal 10px "Nunito", Arial, sans-serif';
  ctx.fillStyle = '#334155';
  ctx.fillText("[09-09 to 09-15]", 1295, 375);
  ctx.fillText("72,019 Buyers", 1295, 392);

  // Section 3: Test Split
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 13px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText("3. HOLDOUT TEST DATASET WINDOW (FINAL BENCHMARK EVALUATION)", 70, 455);

  rc.rectangle(550, 470, 890, 85, {
    stroke: '#1971c2', fill: '#f0f7ff', fillStyle: 'solid', strokeWidth: 1.6, roughness: 0.6
  });
  ctx.fillStyle = '#1971c2';
  ctx.font = 'bold 12px "Nunito", Arial, sans-serif';
  ctx.fillText("Feature Window: 8 Rolling Weeks [2020-07-22 to 2020-09-15]", 570, 495);
  ctx.font = 'normal 11px "Nunito", Arial, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText("Full history up to the final benchmark cutoff T3. Evaluated on genuine unseen customer baskets", 570, 515);
  ctx.fillText("Simulates 100% production condition for real-time recommendation serving", 570, 532);

  // Barrier T3
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(1440, 430);
  ctx.lineTo(1440, 750);
  ctx.stroke();
  ctx.setLineDash([]);

  rc.rectangle(1460, 470, 150, 85, {
    stroke: '#7950f2', fill: '#faf5ff', fillStyle: 'solid', strokeWidth: 1.6, roughness: 0.6
  });
  ctx.fillStyle = '#7950f2';
  ctx.font = 'bold 12px "Nunito", Arial, sans-serif';
  ctx.fillText("Test: 1 Wk", 1475, 495);
  ctx.font = 'normal 10px "Nunito", Arial, sans-serif';
  ctx.fillStyle = '#334155';
  ctx.fillText("[09-16 to 09-22]", 1475, 515);
  ctx.fillText("Final Score", 1475, 532);

  // Anti-Leakage Shield Box
  rc.rectangle(70, 590, 1540, 130, {
    stroke: '#dc2626', fill: '#fef2f2', fillStyle: 'solid', strokeWidth: 1.6, roughness: 0.6
  });
  ctx.fillStyle = '#991b1b';
  ctx.font = 'bold 13px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText("STRICT ZERO DATA LEAKAGE MATHEMATICAL PROOF & GOVERNANCE:", 95, 620);

  ctx.font = 'normal 11px "Nunito", Arial, sans-serif';
  ctx.fillStyle = '#334155';
  ctx.fillText("1. Boundary Law: For any target period starting at Cutoff T, Feature Window F(T) = [T - 8 weeks, T). Invariant: intersect(F(T), [T, inf)) = EMPTY SET.", 95, 645);
  ctx.fillText("2. Point-in-Time Correctness: Bestseller ranks, customer recency, and repurchase counts are strictly computed from past transactions.", 95, 665);
  ctx.fillText("3. Automated QA Guardrail: test_pipeline.py executes temporal assertions verifying max(tx.t_dat) < Cutoff_T across all training folds.", 95, 685);
  ctx.fillText("4. Production Parity: The exact same feature calculation logic applies during real-time online inference, preventing train-serve skew.", 95, 705);

  // Bottom Footer
  rc.rectangle(40, 850, 1640, 54, {
    stroke: '#2f9e44', fill: '#f0fdf4', fillStyle: 'solid', strokeWidth: 1.5, roughness: 0.6
  });
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 12px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText("HCMUT CO5119 / CO3041 CAPSTONE ARCHITECTURE • TEMPORAL SPLIT ZERO LEAKAGE CERTIFIED", 860, 872);
  ctx.font = 'normal 11px "Nunito", Arial, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText("Validates MAP@12 = 0.02428 & NDCG@12 = 0.03810 on Real-World H&M Transaction Ground Truth", 860, 892);
`;

// -----------------------------------------------------------------------------
// DIAGRAM 6 VI: Retraining Sequence Diagram (Vietnamese)
// -----------------------------------------------------------------------------
const drawDiagram6SeqVI = `
  const actors = [
    { x: 120, name1: "Data Scientist", name2: "Giao dien DS", color: "#1971c2" },
    { x: 450, name1: "FastAPI Gateway", name2: "/api/hm_ai", color: "#f76707" },
    { x: 800, name1: "Worker Thread", name2: "threading.Thread", color: "#2f9e44" },
    { x: 1170, name1: "Kaggle / Local", name2: "hub_pipeline.py", color: "#7950f2" },
    { x: 1530, name1: "PostgreSQL / DB", name2: "user_recommendations", color: "#1098ad" }
  ];

  actors.forEach(a => {
    rc.rectangle(a.x - 75, 40, 150, 48, {
      stroke: a.color, fill: '#ffffff', fillStyle: 'solid', strokeWidth: 1.8, roughness: 0.6
    });
    ctx.fillStyle = a.color;
    ctx.font = 'bold 12.5px "Nunito", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(a.name1, a.x, 62);
    ctx.font = 'normal 10.5px "Nunito", Arial, sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.fillText(a.name2, a.x, 77);

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(a.x, 90);
    ctx.lineTo(a.x, 830);
    ctx.stroke();
    ctx.setLineDash([]);
  });

  drawBadgeArrow(120, 125, 450, 125, "1. PUT /ai/config", "Cau hinh tham so: weeks=8, trees=200", "#1971c2");
  drawBadgeArrow(120, 195, 450, 195, "2. POST /ai/train", "Kich hoat tai huan luyen bat dong bo", "#1971c2");
  drawSelfLoop(450, 245, 290, "3. Khoa Thread & Bao ve", "Kiem tra is_running=false & khoa", "#f76707");

  drawBadgeArrow(450, 335, 800, 335, "4. Tach Background Thread", "Giai phong vong lap su kien HTTP", "#2f9e44");
  drawBadgeArrow(450, 405, 120, 405, "5. Phan hoi 202 Accepted", "run_id: run_2026..., status: started", "#1971c2");

  drawBadgeArrow(800, 465, 1170, 465, "6. Khoi chay hub_pipeline.py", "Thuc thi 6 buoc tren dataset H&M", "#7950f2");
  drawSelfLoop(1170, 520, 565, "7. Pipeline Thuc thi 5 Giai doan", "Chia tap -> Ung vien -> Features -> Fit -> Eval", "#7950f2");

  drawBadgeArrow(1170, 615, 800, 615, "8. Pipeline Hoan tat & Xuat file", "summary.json, recommendations.csv", "#7950f2");
  drawSelfLoop(800, 665, 710, "9. Kiem dinh Nguong Baseline", "Dam bao MAP@12 >= Max Baseline", "#2f9e44");

  drawBadgeArrow(800, 755, 1530, 755, "10. Nap Top-50 Goi y vao CSDL", "Cap nhat user_recommendations & versions", "#1098ad");
  drawBadgeArrow(120, 810, 450, 810, "11. GET /ai/progress (Xong)", "Polling hoan tat -> Status: 'written'", "#1971c2");

  rc.rectangle(40, 850, 1640, 54, {
    stroke: '#1971c2', fill: '#f0f7ff', fillStyle: 'solid', strokeWidth: 1.5, roughness: 0.6
  });
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 12px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText("KIEN TRUC BAT DONG BO UC-05: KHONG CHAN GIAO DIEN • HUAN LUYEN TAI LAP DUOC • KIEM SOAT BASELINE CHAT CHE", 860, 872);
  ctx.font = 'normal 11px "Nunito", Arial, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText("Client phan hoi tuc thi < 15ms | Tu dong giu mo hinh cu neu MAP@12 giam | Ghi nhat ky day du vao model_versions", 860, 892);
`;

// -----------------------------------------------------------------------------
// DIAGRAM 7 VI: Temporal Split Architecture (Vietnamese)
// -----------------------------------------------------------------------------
const drawDiagram7SplitVI = `
  rc.rectangle(40, 40, 1640, 780, {
    stroke: '#1971c2', fill: '#ffffff', fillStyle: 'solid', strokeWidth: 1.8, roughness: 0.6
  });

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 14px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText("TRUC THOI GIAN THUC TE: 2020-06-24  ────────>  2020-09-22 (BENCHMARK 31.78M GIAO DICH H&M)", 70, 75);

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(70, 100);
  ctx.lineTo(1630, 100);
  ctx.stroke();

  const ticks = [
    { x: 100, label: "2020-06-24", sub: "Bat dau W-8" },
    { x: 420, label: "2020-07-15", sub: "Val Feat Start" },
    { x: 550, label: "2020-07-22", sub: "Test Feat Start" },
    { x: 920, label: "2020-08-18", sub: "Cutoff T1" },
    { x: 1260, label: "2020-09-08", sub: "Cutoff T2" },
    { x: 1440, label: "2020-09-15", sub: "Cutoff T3" },
    { x: 1610, label: "2020-09-22", sub: "Ket thuc Test" }
  ];

  ticks.forEach(t => {
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(t.x, 92);
    ctx.lineTo(t.x, 108);
    ctx.stroke();

    ctx.fillStyle = '#334155';
    ctx.font = 'bold 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(t.label, t.x, 122);
    ctx.font = 'normal 9.5px "Nunito", Arial, sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.fillText(t.sub, t.x, 134);
  });

  // Section 1
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 13px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText("1. TAP DU LIEU HUAN LUYEN (TRAIN - TUAN 1, 2, 3)", 70, 175);

  rc.rectangle(100, 190, 820, 85, {
    stroke: '#1971c2', fill: '#f0f7ff', fillStyle: 'solid', strokeWidth: 1.6, roughness: 0.6
  });
  ctx.fillStyle = '#1971c2';
  ctx.font = 'bold 12px "Nunito", Arial, sans-serif';
  ctx.fillText("Cua so Trich xuat Dac trung: 8 Tuan Truot [2020-06-24 den 2020-08-18]", 120, 215);
  ctx.font = 'normal 11px "Nunito", Arial, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText("Tinh toan: Tan suat mua, Do moi, Bestseller quoc gia & Dong mua sam chat che truoc moc Cutoff T1", 120, 235);
  ctx.fillText("Cam ket 0 Ro ri: Moi giao dich t >= 2020-08-19 hoan toan bi che giau, khong the truy cap", 120, 252);

  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(920, 170);
  ctx.lineTo(920, 750);
  ctx.stroke();
  ctx.setLineDash([]);

  rc.rectangle(940, 190, 320, 85, {
    stroke: '#2f9e44', fill: '#f0fdf4', fillStyle: 'solid', strokeWidth: 1.6, roughness: 0.6
  });
  ctx.fillStyle = '#2f9e44';
  ctx.font = 'bold 12px "Nunito", Arial, sans-serif';
  ctx.fillText("Nhan Huan luyen: 3 Tuan", 955, 215);
  ctx.font = 'normal 10.5px "Nunito", Arial, sans-serif';
  ctx.fillStyle = '#334155';
  ctx.fillText("[2020-08-19 den 2020-09-08]", 955, 235);
  ctx.fillText("Nhan Duong: Y=1 (Co mua trong 3 tuan)", 955, 252);

  // Section 2
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 13px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText("2. TAP DU LIEU KIEM DINH (VALIDATION - CHON MODEL & KIEM TRA BASELINE)", 70, 315);

  rc.rectangle(420, 330, 840, 85, {
    stroke: '#1971c2', fill: '#f0f7ff', fillStyle: 'solid', strokeWidth: 1.6, roughness: 0.6
  });
  ctx.fillStyle = '#1971c2';
  ctx.font = 'bold 12px "Nunito", Arial, sans-serif';
  ctx.fillText("Cua so Trich xuat Dac trung: 8 Tuan Truot [2020-07-15 den 2020-09-08]", 440, 355);
  ctx.font = 'normal 11px "Nunito", Arial, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText("Truot tien 3 tuan de phan anh dung trang thai inference truoc them tuan Validation", 440, 375);
  ctx.fillText("Khong ro ri tu tap kiem dinh: Toan bo dac trung dong bang tai Cutoff T2 (2020-09-08 23:59:59)", 440, 392);

  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(1260, 290);
  ctx.lineTo(1260, 750);
  ctx.stroke();
  ctx.setLineDash([]);

  rc.rectangle(1280, 330, 160, 85, {
    stroke: '#d97706', fill: '#fffbeb', fillStyle: 'solid', strokeWidth: 1.6, roughness: 0.6
  });
  ctx.fillStyle = '#d97706';
  ctx.font = 'bold 12px "Nunito", Arial, sans-serif';
  ctx.fillText("Val: 1 Tuan", 1295, 355);
  ctx.font = 'normal 10px "Nunito", Arial, sans-serif';
  ctx.fillStyle = '#334155';
  ctx.fillText("[09-09 den 09-15]", 1295, 375);
  ctx.fillText("72.019 Khach", 1295, 392);

  // Section 3
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 13px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText("3. TAP DU LIEU DANH GIA CUOI (HOLDOUT TEST - DANH GIA BENCHMARK)", 70, 455);

  rc.rectangle(550, 470, 890, 85, {
    stroke: '#1971c2', fill: '#f0f7ff', fillStyle: 'solid', strokeWidth: 1.6, roughness: 0.6
  });
  ctx.fillStyle = '#1971c2';
  ctx.font = 'bold 12px "Nunito", Arial, sans-serif';
  ctx.fillText("Cua so Trich xuat Dac trung: 8 Tuan Truot [2020-07-22 den 2020-09-15]", 570, 495);
  ctx.font = 'normal 11px "Nunito", Arial, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText("Lich su day du tinh den Cutoff T3. Danh gia tren gio hang that su ma mo hinh chua tung nhin thay", 570, 515);
  ctx.fillText("Mo phong 100% moi truong production thuc te khi he thong phuc vu truc tuyen", 570, 532);

  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(1440, 430);
  ctx.lineTo(1440, 750);
  ctx.stroke();
  ctx.setLineDash([]);

  rc.rectangle(1460, 470, 150, 85, {
    stroke: '#7950f2', fill: '#faf5ff', fillStyle: 'solid', strokeWidth: 1.6, roughness: 0.6
  });
  ctx.fillStyle = '#7950f2';
  ctx.font = 'bold 12px "Nunito", Arial, sans-serif';
  ctx.fillText("Test: 1 Tuan", 1475, 495);
  ctx.font = 'normal 10px "Nunito", Arial, sans-serif';
  ctx.fillStyle = '#334155';
  ctx.fillText("[09-16 den 09-22]", 1475, 515);
  ctx.fillText("Diem chuan", 1475, 532);

  // Shield
  rc.rectangle(70, 590, 1540, 130, {
    stroke: '#dc2626', fill: '#fef2f2', fillStyle: 'solid', strokeWidth: 1.6, roughness: 0.6
  });
  ctx.fillStyle = '#991b1b';
  ctx.font = 'bold 13px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText("CHUNG MINH TOAN HOC & NGUYEN TAC CHONG RO RI DU LIEU TUYET DOI:", 95, 620);

  ctx.font = 'normal 11px "Nunito", Arial, sans-serif';
  ctx.fillStyle = '#334155';
  ctx.fillText("1. Dinh luat Bien: Moi dac trung tai Cutoff T chi duoc phep truy cap [T - 8 tuan, T). Giao tap tuong lai F(T) ∩ [T, inf) = TONG RONG.", 95, 645);
  ctx.fillText("2. Dung dan tai thoi diem (Point-in-Time): Thu hang bestseller, khoang cach ngay mua tinh hoan toan tren qua khu.", 95, 665);
  ctx.fillText("3. Kiem thu tu dong: test_pipeline.py chay assert xac nhan max(tx.t_dat) < Cutoff_T tren moi tap du lieu.", 95, 685);
  ctx.fillText("4. Nhat quan Train-Serve: Logic tinh dac trung offline va online trung khop hoan toan, chong hien tuong lech tap.", 95, 705);

  rc.rectangle(40, 850, 1640, 54, {
    stroke: '#2f9e44', fill: '#f0fdf4', fillStyle: 'solid', strokeWidth: 1.5, roughness: 0.6
  });
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 12px "Nunito", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText("DO AN MON HE THONG THONG MINH (CO5119 / CO3041) • CHUNG NHAN 0 RO RI DU LIEU THEO TRUC THOI GIAN", 860, 872);
  ctx.font = 'normal 11px "Nunito", Arial, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText("Bao chung cho MAP@12 = 0.02428 & NDCG@12 = 0.03810 tren tap giao dich thuc te cua Kaggle H&M", 860, 892);
`;

async function run() {
  console.log("=== GENERATING PROFESSIONAL DIAGRAMS (ERD, RETRAINING SEQ, TEMPORAL SPLIT) ===");

  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true
  });

  const tasks = [
    {
      title: "Figure 4.2: Relational Database Entity-Relationship Diagram (ERD)",
      subtitle: "3NF Compliant Schema: User Identity, E-Commerce Transactions, and Batch Machine Learning Predictions",
      badge: "3NF COMPLIANT • 10 RELATIONAL TABLES • ZERO REDUNDANCY",
      script: drawDiagram5ErdEN,
      outName: "excalidraw_05_erd_database_schema.png",
      w: 1720, h: 930
    },
    {
      title: "Hinh 4.2: So Do Thuc The Quan He Co So Du Lieu (ERD 3NF)",
      subtitle: "Luoc do 10 bang chuan hoa 3NF: Phan he Dinh danh, Giao dich Thuong mai Dien tu va Luu tru Mo hinh AI",
      badge: "CHUAN HOA 3NF • 10 BANG QUAN HE • 0 DI THUONG",
      script: drawDiagram5ErdVI,
      outName: "excalidraw_05_erd_database_schema_vi.png",
      w: 1720, h: 930
    },
    {
      title: "Figure 3.2: Asynchronous Background Model Retraining Sequence Flow",
      subtitle: "Decoupled Retraining Cycle: UI Trigger -> Fast API 202 Accepted -> Detached Thread -> Kaggle ML Pipeline -> DB Upsert",
      badge: "UC-05 ASYNC PIPELINE • NON-BLOCKING UI • MAP@12 GUARDRAIL",
      script: drawDiagram6SeqEN,
      outName: "excalidraw_06_model_retraining_sequence.png",
      w: 1720, h: 930
    },
    {
      title: "Hinh 3.2: So Do Tuan Tu Tai Huan Luyen Mo Hinh Bat Dong Bo (UC-05)",
      subtitle: "Quy trinh bat dong bo: UI Trigger -> FastAPI 202 Accepted -> Worker Thread -> Hub Pipeline -> DB Upsert",
      badge: "UC-05 ASYNC PIPELINE • GIAI PHONG UI • BASELINE GUARDRAIL",
      script: drawDiagram6SeqVI,
      outName: "excalidraw_06_model_retraining_sequence_vi.png",
      w: 1720, h: 930
    },
    {
      title: "Figure 5.6: Temporal Rolling Window Split Architecture & Zero-Leakage Guarantee",
      subtitle: "Strict Point-in-Time Anti-Leakage Sliding Windows: 8-Week Feature History -> Cutoff Wall -> Target Label Windows",
      badge: "ZERO DATA LEAKAGE • SLIDING TEMPORAL SPLIT • KAGGLE BENCHMARK",
      script: drawDiagram7SplitEN,
      outName: "excalidraw_07_temporal_split_architecture.png",
      w: 1720, h: 930
    },
    {
      title: "Hinh 5.6: Kien Truc Chia Tap Cua So Truot Thoi Gian & Cam Ket Chong Ro Ri Du Lieu",
      subtitle: "Cua so truot thoi gian chat che: 8 Tuan dac trung lich su -> Buc tuong Cutoff -> Nhan muc tieu",
      badge: "0 RO RI DU LIEU • TEMPORAL SLIDING SPLIT • KAGGLE BENCHMARK",
      script: drawDiagram7SplitVI,
      outName: "excalidraw_07_temporal_split_architecture_vi.png",
      w: 1720, h: 930
    }
  ];

  for (const t of tasks) {
    const page = await browser.newPage({
      viewport: { width: 1800, height: 1100 },
      deviceScaleFactor: 2
    });

    const html = buildDiagramHtml(t.title, t.subtitle, t.badge, t.script, t.w, t.h);
    await page.setContent(html, { waitUntil: 'load' });
    await page.waitForTimeout(600);

    const canvasHandle = await page.$('#canvas');
    const outPath = path.join(ASSETS_DIR, t.outName);
    await canvasHandle.screenshot({ path: outPath });
    console.log(`[RENDERED] ${outPath}`);
    await page.close();
  }

  await browser.close();
  console.log("=== ALL NEW DIAGRAMS RENDERED CRISPLY IN ULTRA-HD 2X ===");
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
