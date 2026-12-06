
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

const API_BASE_URL = import.meta.env.DEV
    ? "http://localhost:8080"
    : "https://foodxpress-fmpb.onrender.com";

const PURPLE = "#641bc2";
const DARK_PURPLE = "#351078";

function AdminCodDepositAnalytics() {
    const navigate = useNavigate();

    const [deposits, setDeposits] = useState({
        PENDING: [],
        VERIFIED: [],
        REJECTED: [],
    });

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const loadAnalytics = async () => {
            try {
                const token = localStorage.getItem("adminToken");

                if (!token) {
                    navigate("/admin/login");
                    return;
                }

                const statuses = ["pending", "verified", "rejected"];

                const responses = await Promise.all(
                    statuses.map((status) =>
                        fetch(
                            `${API_BASE_URL}/api/admin/cod-deposits/${status}`,
                            {
                                headers: {
                                    Authorization: `Bearer ${token}`,
                                    "Content-Type": "application/json",
                                },
                            }
                        )
                    )
                );

                if (responses.some(
                    (response) =>
                        response.status === 401 ||
                        response.status === 403
                )) {
                    localStorage.removeItem("adminToken");
                    navigate("/admin/login");
                    return;
                }

                const failed = responses.find(
                    (response) => !response.ok
                );

                if (failed) {
                    throw new Error(
                        `Unable to load analytics (${failed.status}).`
                    );
                }

                const results = await Promise.all(
                    responses.map((response) => response.json())
                );

                setDeposits({
                    PENDING: Array.isArray(results[0]) ? results[0] : [],
                    VERIFIED: Array.isArray(results[1]) ? results[1] : [],
                    REJECTED: Array.isArray(results[2]) ? results[2] : [],
                });
            } catch (err) {
                console.error("COD analytics error:", err);
                setError(err.message || "Unable to load analytics.");
            } finally {
                setLoading(false);
            }
        };

        loadAnalytics();
    }, [navigate]);

    const formatCurrency = (amount) =>
        new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            minimumFractionDigits: 2,
        }).format(Number(amount || 0));

    const allDeposits = useMemo(
        () => [
            ...deposits.PENDING,
            ...deposits.VERIFIED,
            ...deposits.REJECTED,
        ],
        [deposits]
    );

    const getAmount = (list) =>
        list.reduce(
            (sum, deposit) => sum + Number(deposit.amount || 0),
            0
        );

    const totalAmount = getAmount(allDeposits);

    const paymentMethods = useMemo(() => {
        const counts = {
            CASH: 0,
            UPI: 0,
            BANK_TRANSFER: 0,
        };

        allDeposits.forEach((deposit) => {
            const method = String(
                deposit.depositMethod || ""
            ).toUpperCase();

            if (method === "CASH") {
                counts.CASH++;
            } else if (method === "UPI") {
                counts.UPI++;
            } else if (
                method === "BANK_TRANSFER" ||
                method === "BANK TRANSFER"
            ) {
                counts.BANK_TRANSFER++;
            }
        });

        return counts;
    }, [allDeposits]);

    const statusData = [
        {
            label: "Pending",
            count: deposits.PENDING.length,
            amount: getAmount(deposits.PENDING),
            color: "#e5a000",
        },
        {
            label: "Verified",
            count: deposits.VERIFIED.length,
            amount: getAmount(deposits.VERIFIED),
            color: "#198754",
        },
        {
            label: "Rejected",
            count: deposits.REJECTED.length,
            amount: getAmount(deposits.REJECTED),
            color: "#dc3545",
        },
    ];

    const methodData = [
        { label: "Cash", count: paymentMethods.CASH },
        { label: "UPI", count: paymentMethods.UPI },
        {
            label: "Bank Transfer",
            count: paymentMethods.BANK_TRANSFER,
        },
    ];

    const maxStatusCount = Math.max(
        deposits.PENDING.length,
        deposits.VERIFIED.length,
        deposits.REJECTED.length,
        1
    );

    const maxMethodCount = Math.max(
        ...Object.values(paymentMethods),
        1
    );

    if (loading) {
        return (
            <div style={styles.loading}>
                Loading COD deposit analytics...
            </div>
        );
    }

    return (
        <div style={styles.page}>
            <header style={styles.header}>
                <h1 style={styles.brand}>♨ Food Xpress</h1>

                <button
                    style={styles.backButton}
                    onClick={() => navigate("/admin/cod-deposits")}
                >
                    ← Back to COD Deposits
                </button>
            </header>

            <main style={styles.container}>
                <div style={styles.headingSection}>
                    <h2 style={styles.title}>
                        COD Deposit Analytics
                    </h2>

                    <p style={styles.subtitle}>
                        Monitor delivery partner cash deposits,
                        verifications and payment methods.
                    </p>
                </div>

                {error && (
                    <div style={styles.error}>
                        {error}
                    </div>
                )}

                <section style={styles.summaryGrid}>
                    <SummaryCard
                        label="Total Deposits"
                        value={allDeposits.length}
                    />

                    <SummaryCard
                        label="Total Deposit Amount"
                        value={formatCurrency(totalAmount)}
                    />

                    <SummaryCard
                        label="Pending Amount"
                        value={formatCurrency(getAmount(deposits.PENDING))}
                    />

                    <SummaryCard
                        label="Verified Amount"
                        value={formatCurrency(getAmount(deposits.VERIFIED))}
                    />

                    <SummaryCard
                        label="Rejected Amount"
                        value={formatCurrency(getAmount(deposits.REJECTED))}
                    />
                </section>

                <section style={styles.chartGrid}>
                    <div style={styles.chartCard}>
                        <h3 style={styles.cardTitle}>
                            Deposit Status Overview
                        </h3>

                        {statusData.map((item) => (
                            <div key={item.label} style={styles.barItem}>
                                <div style={styles.barHeading}>
                                    <strong>{item.label}</strong>
                                    <span>{item.count} deposits</span>
                                </div>

                                <div style={styles.barBackground}>
                                    <div
                                        style={{
                                            ...styles.bar,
                                            width: `${(item.count / maxStatusCount) * 100}%`,
                                            background: item.color,
                                        }}
                                    />
                                </div>

                                <div style={styles.amountText}>
                                    {formatCurrency(item.amount)}
                                </div>
                            </div>
                        ))}
                    </div>

                    <div style={styles.chartCard}>
                        <h3 style={styles.cardTitle}>
                            Payment Method Breakdown
                        </h3>

                        {methodData.map((item) => (
                            <div key={item.label} style={styles.barItem}>
                                <div style={styles.barHeading}>
                                    <strong>{item.label}</strong>
                                    <span>{item.count} deposits</span>
                                </div>

                                <div style={styles.barBackground}>
                                    <div
                                        style={{
                                            ...styles.bar,
                                            width: `${(item.count / maxMethodCount) * 100}%`,
                                            background: PURPLE,
                                        }}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                <section style={styles.tableCard}>
                    <h3 style={styles.cardTitle}>
                        Deposit Summary
                    </h3>

                    <div style={styles.tableWrapper}>
                        <table style={styles.table}>
                            <thead>
                                <tr>
                                    <th>Status</th>
                                    <th>Number of Deposits</th>
                                    <th>Total Amount</th>
                                </tr>
                            </thead>

                            <tbody>
                                {statusData.map((item) => (
                                    <tr key={item.label}>
                                        <td>{item.label}</td>
                                        <td>{item.count}</td>
                                        <td>{formatCurrency(item.amount)}</td>
                                    </tr>
                                ))}

                                <tr style={styles.totalRow}>
                                    <td>Total</td>
                                    <td>{allDeposits.length}</td>
                                    <td>{formatCurrency(totalAmount)}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </section>
            </main>
        </div>
    );
}

function SummaryCard({ label, value }) {
    return (
        <div style={styles.summaryCard}>
            <p style={styles.summaryLabel}>{label}</p>
            <h2 style={styles.summaryValue}>{value}</h2>
        </div>
    );
}

const styles = {
    page: {
        minHeight: "100vh",
        background: "#f5f2fa",
        fontFamily: "Arial, sans-serif",
        color: "#282039",
    },

    header: {
        background: `linear-gradient(110deg, ${DARK_PURPLE}, ${PURPLE})`,
        color: "#fff",
        padding: "18px 5%",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: "15px",
        flexWrap: "wrap",
    },

    brand: {
        margin: 0,
        fontSize: "25px",
        fontWeight: 800,
    },

    backButton: {
        background: "#fff",
        color: DARK_PURPLE,
        border: "none",
        padding: "11px 18px",
        borderRadius: "8px",
        cursor: "pointer",
        fontWeight: 700,
    },

    container: {
        width: "92%",
        maxWidth: "1300px",
        margin: "30px auto",
    },

    headingSection: {
        marginBottom: "25px",
    },

    title: {
        color: DARK_PURPLE,
        fontSize: "28px",
        margin: 0,
    },

    subtitle: {
        color: "#777",
        marginTop: "8px",
    },

    summaryGrid: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
        gap: "16px",
        marginBottom: "25px",
    },

    summaryCard: {
        background: "#fff",
        padding: "22px",
        borderRadius: "12px",
        borderLeft: `4px solid ${PURPLE}`,
        boxShadow: "0 3px 12px rgba(40,20,70,0.07)",
    },

    summaryLabel: {
        color: "#777",
        margin: 0,
        fontSize: "14px",
    },

    summaryValue: {
        color: DARK_PURPLE,
        fontSize: "23px",
        margin: "13px 0 0",
        overflowWrap: "anywhere",
    },

    chartGrid: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
        gap: "20px",
        marginBottom: "25px",
    },

    chartCard: {
        background: "#fff",
        padding: "23px",
        borderRadius: "12px",
        boxShadow: "0 3px 12px rgba(40,20,70,0.07)",
    },

    cardTitle: {
        color: DARK_PURPLE,
        margin: "0 0 22px",
        fontSize: "19px",
    },

    barItem: {
        marginBottom: "22px",
    },

    barHeading: {
        display: "flex",
        justifyContent: "space-between",
        gap: "10px",
        marginBottom: "8px",
        fontSize: "14px",
    },

    barBackground: {
        height: "13px",
        background: "#eee8f7",
        borderRadius: "20px",
        overflow: "hidden",
    },

    bar: {
        height: "100%",
        borderRadius: "20px",
        transition: "width 0.3s ease",
    },

    amountText: {
        color: "#777",
        fontSize: "12px",
        marginTop: "6px",
    },

    tableCard: {
        background: "#fff",
        padding: "23px",
        borderRadius: "12px",
        boxShadow: "0 3px 12px rgba(40,20,70,0.07)",
    },

    tableWrapper: {
        width: "100%",
        overflowX: "auto",
    },

    table: {
        width: "100%",
        borderCollapse: "collapse",
        minWidth: "400px",
        textAlign: "left",
    },

    totalRow: {
        fontWeight: 800,
        color: DARK_PURPLE,
        background: "#f2ecfb",
    },

    error: {
        background: "#fde8e8",
        color: "#a52222",
        padding: "13px",
        borderRadius: "8px",
        marginBottom: "18px",
    },

    loading: {
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        fontFamily: "Arial, sans-serif",
        color: DARK_PURPLE,
        fontSize: "18px",
    },
};

export default AdminCodDepositAnalytics;
