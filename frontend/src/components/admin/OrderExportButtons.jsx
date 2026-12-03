import React from "react";
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

function OrderExportButtons({ orders = [], filteredOrders = [] }) {
  const exportOrders =
    filteredOrders.length > 0 ? filteredOrders : orders;

  const formatDate = (value) => {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "—";
    }

    return date.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatAmount = (value) => {
    return `₹${Number(value || 0).toFixed(2)}`;
  };

  const getOrderStatus = (order) => {
    return String(order.status || "UNKNOWN")
      .toUpperCase()
      .replaceAll("_", " ");
  };

  const getPaymentStatus = (order) => {
    return String(order.paymentStatus || "UNKNOWN").toUpperCase();
  };

  const getRestaurantNames = (order) => {
    const names = [
      ...new Set(
        (order.items || [])
          .map((item) => item.restaurantName)
          .filter(Boolean)
      ),
    ];

    return names.join(", ") || "—";
  };

  const getFoodNames = (order) => {
    const names = (order.items || [])
      .map((item) => item.foodName)
      .filter(Boolean);

    return names.join(", ") || "—";
  };

  const getAddress = (order) => {
    return [
      order.addressLine,
      order.city,
      order.state,
      order.pincode,
    ]
      .filter(Boolean)
      .join(", ") || "—";
  };

  const exportToExcel = () => {
    if (exportOrders.length === 0) {
      alert("No orders available to export.");
      return;
    }

    const data = exportOrders.map((order) => ({
      "Order ID": order.id || "—",
      "Customer Name": order.customerName || "—",
      "Customer Email": order.customerEmail || "—",
      "Customer Phone": order.customerPhone || "—",
      "Recipient Name": order.recipientName || "—",
      "Delivery Phone": order.deliveryPhone || "—",
      Restaurant: getRestaurantNames(order),
      "Food Items": getFoodNames(order),
      "Order Date": formatDate(order.orderDate),
      "Total Amount": Number(order.totalAmount || 0),
      "Order Status": getOrderStatus(order),
      "Payment Status": getPaymentStatus(order),
      "Payment Method": order.paymentMethod || "—",
      "Address Type": order.addressLabel || "—",
      Address: getAddress(order),
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);

    worksheet["!cols"] = [
      { wch: 12 },
      { wch: 22 },
      { wch: 30 },
      { wch: 16 },
      { wch: 22 },
      { wch: 16 },
      { wch: 28 },
      { wch: 40 },
      { wch: 24 },
      { wch: 18 },
      { wch: 22 },
      { wch: 20 },
      { wch: 18 },
      { wch: 18 },
      { wch: 45 },
    ];

    const workbook = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(
      workbook,
      worksheet,
      "Food Xpress Orders"
    );

    const date = new Date().toISOString().split("T")[0];

    XLSX.writeFile(
      workbook,
      `Food-Xpress-Orders-${date}.xlsx`
    );
  };

  const exportToPDF = () => {
    if (exportOrders.length === 0) {
      alert("No orders available to export.");
      return;
    }

    const doc = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
    });

    const date = new Date().toLocaleDateString("en-IN");

    doc.setFontSize(18);
    doc.setTextColor(53, 16, 120);
    doc.text("Food Xpress - Orders Report", 14, 15);

    doc.setFontSize(10);
    doc.setTextColor(90, 90, 90);

    doc.text(`Generated on: ${date}`, 14, 22);

    doc.text(
      `Total Orders: ${exportOrders.length}`,
      14,
      28
    );

    const tableData = exportOrders.map((order) => [
      `#${order.id || "—"}`,
      order.customerName || "—",
      getRestaurantNames(order),
      getFoodNames(order),
      formatDate(order.orderDate),
      formatAmount(order.totalAmount),
      getOrderStatus(order),
      getPaymentStatus(order),
      order.paymentMethod || "—",
    ]);

    autoTable(doc, {
      startY: 34,

      head: [
        [
          "Order ID",
          "Customer",
          "Restaurant",
          "Food Items",
          "Order Date",
          "Amount",
          "Status",
          "Payment",
          "Method",
        ],
      ],

      body: tableData,

      theme: "grid",

      headStyles: {
        fillColor: [100, 27, 194],
        textColor: [255, 255, 255],
        fontStyle: "bold",
        fontSize: 8,
      },

      bodyStyles: {
        fontSize: 7,
        textColor: [40, 40, 40],
      },

      alternateRowStyles: {
        fillColor: [248, 245, 255],
      },

      styles: {
        cellPadding: 2,
        overflow: "linebreak",
        valign: "middle",
      },

      columnStyles: {
        0: { cellWidth: 17 },
        1: { cellWidth: 30 },
        2: { cellWidth: 35 },
        3: { cellWidth: 45 },
        4: { cellWidth: 28 },
        5: { cellWidth: 22 },
        6: { cellWidth: 28 },
        7: { cellWidth: 22 },
        8: { cellWidth: 25 },
      },

      margin: {
        left: 10,
        right: 10,
      },

      didDrawPage: (data) => {
        doc.setFontSize(8);
        doc.setTextColor(100, 100, 100);

        doc.text(
          "Food Xpress | Admin Orders",
          10,
          doc.internal.pageSize.height - 7
        );

        doc.text(
          `Page ${data.pageNumber}`,
          doc.internal.pageSize.width - 25,
          doc.internal.pageSize.height - 7
        );
      },
    });

    const fileDate = new Date()
      .toISOString()
      .split("T")[0];

    doc.save(
      `Food-Xpress-Orders-${fileDate}.pdf`
    );
  };

  return (
    <div className="d-flex flex-wrap gap-2">
      <button
        type="button"
        className="btn btn-success"
        onClick={exportToExcel}
        disabled={exportOrders.length === 0}
      >
        📊 Export Excel
      </button>

      <button
        type="button"
        className="btn btn-danger"
        onClick={exportToPDF}
        disabled={exportOrders.length === 0}
      >
        📄 Export PDF
      </button>
    </div>
  );
}

export default OrderExportButtons;