
import React, {
    useCallback,
    useEffect,
    useMemo,
    useState,
} from "react";
import { useNavigate } from "react-router-dom";

const API_BASE_URL = import.meta.env.DEV
    ? "http://localhost:8080"
    : "https://foodxpress-fmpb.onrender.com";

const PURPLE = "#641bc2";
const DARK_PURPLE = "#351078";

function AdminCodDeposits() {
    const navigate = useNavigate();

    const [activeTab, setActiveTab] = useState("PENDING");

    const [deposits, setDeposits] = useState({
        PENDING: [],
        VERIFIED: [],
        REJECTED: [],
    });

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [processingId, setProcessingId] = useState(null);
    const [adminNotes, setAdminNotes] = useState({});

    const getToken = () => localStorage.getItem("adminToken");

    const handleUnauthorized = () => {
        localStorage.removeItem("adminToken");
        navigate("/admin/login");
    };

    const formatCurrency = (amount) =>
        new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            minimumFractionDigits: 2,
        }).format(Number(amount || 0));

    const formatDate = (date) => {
        if (!date) return "—";

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) return "—";

        return parsedDate.toLocaleString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        });
    };

    // =========================================================
    // LOAD ALL THREE DEPOSIT LISTS
    // =========================================================

    const fetchAllDeposits = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const token = getToken();

            if (!token) {
                handleUnauthorized();
                return;
            }

            const headers = {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
            };

            const endpoints = [
                {
                    status: "PENDING",
                    url: "/api/admin/cod-deposits/pending",
                },
                {
                    status: "VERIFIED",
                    url: "/api/admin/cod-deposits/verified",
                },
                {
                    status: "REJECTED",
                    url: "/api/admin/cod-deposits/rejected",
                },
            ];

            const responses = await Promise.all(
                endpoints.map((endpoint) =>
                    fetch(`${API_BASE_URL}${endpoint.url}`, {
                        method: "GET",
                        headers,
                    })
                )
            );

            if (
                responses.some(
                    (response) =>
                        response.status === 401 ||
                        response.status === 403
                )
            ) {
                handleUnauthorized();
                return;
            }

            const failedResponse = responses.find(
                (response) => !response.ok
            );

            if (failedResponse) {
                throw new Error(
                    `Unable to load COD deposits (${failedResponse.status}).`
                );
            }

            const data = await Promise.all(
                responses.map((response) => response.json())
            );

            setDeposits({
                PENDING: Array.isArray(data[0]) ? data[0] : [],
                VERIFIED: Array.isArray(data[1]) ? data[1] : [],
                REJECTED: Array.isArray(data[2]) ? data[2] : [],
            });
        } catch (err) {
            console.error("COD deposits loading error:", err);
            setError(err.message || "Unable to load COD deposits.");
        } finally {
            setLoading(false);
        }
    }, [navigate]);

    useEffect(() => {
        fetchAllDeposits();
    }, [fetchAllDeposits]);

    // =========================================================
    // PAYMENT DETAILS
    // =========================================================

    const getPaymentDetails = (deposit) => {
        const method = String(
            deposit.depositMethod || ""
        ).toUpperCase();

        if (method === "UPI") {
            return (
                <div>
                    <div style={styles.detailLabel}>UPI ID</div>
                    <div style={styles.detailValue}>
                        {deposit.senderUpiId || "Not provided"}
                    </div>
                </div>
            );
        }

        if (
            method === "BANK_TRANSFER" ||
            method === "BANK TRANSFER"
        ) {
            return (
                <div>
                    <div style={styles.detailLabel}>
                        Account Holder
                    </div>
                    <div style={styles.detailValue}>
                        {deposit.bankAccountHolderName || "Not provided"}
                    </div>
                </div>
            );
        }

        if (method === "CASH") {
            return (
                <span style={styles.mutedText}>
                    No UPI or bank details required
                </span>
            );
        }

        return <span style={styles.mutedText}>—</span>;
    };

    const getTransactionReference = (deposit) => {
        const method = String(
            deposit.depositMethod || ""
        ).toUpperCase();

        if (method === "CASH") {
            return "Not applicable";
        }

        return deposit.transactionReference || "Not provided";
    };

    // =========================================================
    // VERIFY OR REJECT DEPOSIT
    // =========================================================

    const handleReview = async (deposit, action) => {
        const actionLabel =
            action === "verify" ? "verify" : "reject";

        const confirmed = window.confirm(
            `Are you sure you want to ${actionLabel} deposit #${deposit.id}?`
        );

        if (!confirmed) return;

        setProcessingId(deposit.id);
        setError("");
        setSuccess("");

        try {
            const token = getToken();

            if (!token) {
                handleUnauthorized();
                return;
            }

            const response = await fetch(
                `${API_BASE_URL}/api/admin/cod-deposits/${deposit.id}/${action}`,
                {
                    method: "PATCH",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        adminNote: adminNotes[deposit.id] || "",
                    }),
                }
            );

            if (
                response.status === 401 ||
                response.status === 403
            ) {
                handleUnauthorized();
                return;
            }

            if (!response.ok) {
                const responseText = await response.text();

                throw new Error(
                    responseText ||
                    `Unable to ${actionLabel} deposit (${response.status}).`
                );
            }

            setAdminNotes((previous) => {
                const updated = { ...previous };
                delete updated[deposit.id];
                return updated;
            });

            setSuccess(
                `Deposit #${deposit.id} ${actionLabel}d successfully.`
            );

            // Reload pending, verified and rejected deposits.
            await fetchAllDeposits();

            // Automatically open the corresponding history tab.
            setActiveTab(
                action === "verify" ? "VERIFIED" : "REJECTED"
            );
        } catch (err) {
            console.error(`Deposit ${action} error:`, err);

            setError(
                err.message || `Unable to ${actionLabel} deposit.`
            );
        } finally {
            setProcessingId(null);
        }
    };

    // =========================================================
    // SUMMARY CALCULATIONS
    // =========================================================

    const getTotalAmount = (list) =>
        list.reduce(
            (total, deposit) =>
                total + Number(deposit.amount || 0),
            0
        );

    const pendingDeposits = deposits.PENDING;
    const verifiedDeposits = deposits.VERIFIED;
    const rejectedDeposits = deposits.REJECTED;

    const totalPendingAmount = useMemo(
        () => getTotalAmount(deposits.PENDING),
        [deposits.PENDING]
    );

    const totalVerifiedAmount = useMemo(
        () => getTotalAmount(deposits.VERIFIED),
        [deposits.VERIFIED]
    );

    const totalRejectedAmount = useMemo(
        () => getTotalAmount(deposits.REJECTED),
        [deposits.REJECTED]
    );

    const currentDeposits = deposits[activeTab] || [];

    const cashCount = currentDeposits.filter(
        (deposit) =>
            String(deposit.depositMethod || "").toUpperCase() === "CASH"
    ).length;

    const upiCount = currentDeposits.filter(
        (deposit) =>
            String(deposit.depositMethod || "").toUpperCase() === "UPI"
    ).length;

    const bankCount = currentDeposits.filter((deposit) => {
        const method = String(
            deposit.depositMethod || ""
        ).toUpperCase();

        return (
            method === "BANK_TRANSFER" ||
            method === "BANK TRANSFER"
        );
    }).length;

    const tabInfo = {
        PENDING: {
            title: "Pending Deposit Requests",
            badge: "Pending",
            emptyTitle: "No Pending Deposits",
            emptyMessage:
                "There are currently no COD deposits waiting for approval.",
        },
        VERIFIED: {
            title: "Verified Deposit History",
            badge: "Verified",
            emptyTitle: "No Verified Deposits",
            emptyMessage:
                "No COD deposits have been verified yet.",
        },
        REJECTED: {
            title: "Rejected Deposit History",
            badge: "Rejected",
            emptyTitle: "No Rejected Deposits",
            emptyMessage:
                "No COD deposits have been rejected yet.",
        },
    };

    const currentTabInfo = tabInfo[activeTab];

    // =========================================================
    // RENDER
    // =========================================================

    return (
        <div style={styles.page}>
            <div style={styles.header}>
                <div>
                    <h1 style={styles.heading}>♨️  Food Xpress</h1>
                    
                </div>

                <button
                        style={styles.backButton}
                        onClick={() => navigate("/admin/dashboard")}
                    >
                        Back To Dashboard
                    </button>
            </div>

            <main style={styles.container}>
                <div style={styles.titleSection}>
                    <div>
                        <h2 style={styles.pageTitle}>
                            Manage COD Deposits
                        </h2>

                        <p style={styles.description}>
                            Review delivery partner cash deposits and
                            electronic payment submissions.
                        </p>
                    </div>
                 <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
    <button
        style={styles.analyticsButton}
        onClick={() => navigate("/admin/cod-deposit-analytics")}
    >
        📊 View Analytics
    </button>

    <button
        style={styles.refreshButton}
        onClick={fetchAllDeposits}
        disabled={loading}
    >
        {loading ? "Loading..." : "↻ Refresh"}
    </button>
</div>
                    
                </div>

                {error && (
                    <div style={styles.errorMessage}>
                        {error}
                    </div>
                )}

                {success && (
                    <div style={styles.successMessage}>
                        {success}
                    </div>
                )}

                {/* SUMMARY CARDS */}

                <div style={styles.summaryGrid}>
                    <div style={styles.summaryCard}>
                        <p style={styles.summaryLabel}>
                            Pending Deposits
                        </p>
                        <h2 style={styles.summaryValue}>
                            {pendingDeposits.length}
                        </h2>
                        <p style={styles.summaryAmount}>
                            {formatCurrency(totalPendingAmount)}
                        </p>
                    </div>

                    <div style={styles.summaryCard}>
                        <p style={styles.summaryLabel}>
                            Verified Deposits
                        </p>
                        <h2 style={styles.summaryValue}>
                            {verifiedDeposits.length}
                        </h2>
                        <p style={styles.summaryAmount}>
                            {formatCurrency(totalVerifiedAmount)}
                        </p>
                    </div>

                    <div style={styles.summaryCard}>
                        <p style={styles.summaryLabel}>
                            Rejected Deposits
                        </p>
                        <h2 style={styles.summaryValue}>
                            {rejectedDeposits.length}
                        </h2>
                        <p style={styles.summaryAmount}>
                            {formatCurrency(totalRejectedAmount)}
                        </p>
                    </div>

                    <div style={styles.summaryCard}>
                        <p style={styles.summaryLabel}>
                            UPI Deposits
                        </p>
                        <h2 style={styles.summaryValue}>
                            {upiCount}
                        </h2>
                    </div>

                    <div style={styles.summaryCard}>
                        <p style={styles.summaryLabel}>
                            Bank Transfers
                        </p>
                        <h2 style={styles.summaryValue}>
                            {bankCount}
                        </h2>
                    </div>

                    <div style={styles.summaryCard}>
                        <p style={styles.summaryLabel}>
                            Cash Deposits
                        </p>
                        <h2 style={styles.summaryValue}>
                            {cashCount}
                        </h2>
                    </div>
                </div>

                {/* THREE TABS */}

                <div style={styles.tabsContainer}>
                    <button
                        style={{
                            ...styles.tabButton,
                            ...(activeTab === "PENDING"
                                ? styles.activePendingTab
                                : {}),
                        }}
                        onClick={() => {
                            setActiveTab("PENDING");
                            setError("");
                            setSuccess("");
                        }}
                    >
                        Pending Deposits
                        <span style={styles.tabCount}>
                            {pendingDeposits.length}
                        </span>
                    </button>

                    <button
                        style={{
                            ...styles.tabButton,
                            ...(activeTab === "VERIFIED"
                                ? styles.activeVerifiedTab
                                : {}),
                        }}
                        onClick={() => {
                            setActiveTab("VERIFIED");
                            setError("");
                            setSuccess("");
                        }}
                    >
                        Verified History
                        <span style={styles.tabCount}>
                            {verifiedDeposits.length}
                        </span>
                    </button>

                    <button
                        style={{
                            ...styles.tabButton,
                            ...(activeTab === "REJECTED"
                                ? styles.activeRejectedTab
                                : {}),
                        }}
                        onClick={() => {
                            setActiveTab("REJECTED");
                            setError("");
                            setSuccess("");
                        }}
                    >
                        Rejected History
                        <span style={styles.tabCount}>
                            {rejectedDeposits.length}
                        </span>
                    </button>
                </div>

                {/* DEPOSIT TABLE */}

                <section style={styles.tableCard}>
                    <div style={styles.tableHeader}>
                        <h3 style={styles.tableTitle}>
                            {currentTabInfo.title}
                        </h3>

                        <span
                            style={{
                                ...styles.statusBadge,
                                ...(activeTab === "PENDING"
                                    ? styles.pendingBadge
                                    : activeTab === "VERIFIED"
                                        ? styles.verifiedBadge
                                        : styles.rejectedBadge),
                            }}
                        >
                            {currentDeposits.length}{" "}
                            {currentTabInfo.badge}
                        </span>
                    </div>

                    {loading ? (
                        <div style={styles.emptyState}>
                            Loading COD deposits...
                        </div>
                    ) : currentDeposits.length === 0 ? (
                        <div style={styles.emptyState}>
                            <div style={styles.emptyIcon}>
                                {activeTab === "PENDING"
                                    ? "✓"
                                    : activeTab === "VERIFIED"
                                        ? "✓"
                                        : "—"}
                            </div>

                            <h3>{currentTabInfo.emptyTitle}</h3>

                            <p>
                                {currentTabInfo.emptyMessage}
                            </p>
                        </div>
                    ) : (
                        <div style={styles.tableWrapper}>
                            <table style={styles.table}>
                                <thead>
                                    <tr>
                                        <th style={styles.th}>Deposit ID</th>
                                        <th style={styles.th}>Order ID</th>
                                        <th style={styles.th}>Partner</th>
                                        <th style={styles.th}>Amount</th>
                                        <th style={styles.th}>Method</th>
                                        <th style={styles.th}>Payment Details</th>
                                        <th style={styles.th}>Transaction Reference</th>
                                        <th style={styles.th}>Submitted At</th>

                                        {activeTab !== "PENDING" && (
                                            <>
                                                <th style={styles.th}>Reviewed At</th>
                                                <th style={styles.th}>Admin Note</th>
                                            </>
                                        )}

                                        {activeTab === "PENDING" && (
                                            <>
                                                <th style={styles.th}>Admin Note</th>
                                                <th style={styles.th}>Actions</th>
                                            </>
                                        )}
                                    </tr>
                                </thead>

                                <tbody>
                                    {currentDeposits.map((deposit) => (
                                        <tr key={deposit.id}>
                                            <td style={styles.td}>
                                                #{deposit.id}
                                            </td>

                                            <td style={styles.td}>
                                                #{deposit.orderId ?? "—"}
                                            </td>

                                            <td style={styles.td}>
                                                <strong>
                                                    {deposit.partnerName || "—"}
                                                </strong>

                                                <div style={styles.smallText}>
                                                    Partner ID:{" "}
                                                    {deposit.partnerId ?? "—"}
                                                </div>
                                            </td>

                                            <td style={styles.td}>
                                                <strong style={styles.amount}>
                                                    {formatCurrency(deposit.amount)}
                                                </strong>
                                            </td>

                                            <td style={styles.td}>
                                                <span style={styles.methodBadge}>
                                                    {deposit.depositMethod || "—"}
                                                </span>
                                            </td>

                                            <td style={styles.td}>
                                                {getPaymentDetails(deposit)}
                                            </td>

                                            <td style={styles.td}>
                                                {getTransactionReference(deposit)}
                                            </td>

                                            <td style={styles.td}>
                                                {formatDate(deposit.submittedAt)}
                                            </td>

                                            {activeTab !== "PENDING" && (
                                                <>
                                                    <td style={styles.td}>
                                                        {formatDate(deposit.reviewedAt)}
                                                    </td>

                                                    <td style={styles.td}>
                                                        {deposit.adminNote || (
                                                            <span style={styles.mutedText}>
                                                                No note
                                                            </span>
                                                        )}
                                                    </td>
                                                </>
                                            )}

                                            {activeTab === "PENDING" && (
                                                <>
                                                    <td style={styles.td}>
                                                        <textarea
                                                            rows="2"
                                                            placeholder="Optional note..."
                                                            value={
                                                                adminNotes[deposit.id] || ""
                                                            }
                                                            onChange={(event) =>
                                                                setAdminNotes((previous) => ({
                                                                    ...previous,
                                                                    [deposit.id]: event.target.value,
                                                                }))
                                                            }
                                                            style={styles.noteInput}
                                                        />
                                                    </td>

                                                    <td style={styles.td}>
                                                        <div style={styles.actionButtons}>
                                                            <button
                                                                style={styles.verifyButton}
                                                                disabled={
                                                                    processingId === deposit.id
                                                                }
                                                                onClick={() =>
                                                                    handleReview(deposit, "verify")
                                                                }
                                                            >
                                                                {processingId === deposit.id
                                                                    ? "Please wait..."
                                                                    : "Verify"}
                                                            </button>

                                                            <button
                                                                style={styles.rejectButton}
                                                                disabled={
                                                                    processingId === deposit.id
                                                                }
                                                                onClick={() =>
                                                                    handleReview(deposit, "reject")
                                                                }
                                                            >
                                                                Reject
                                                            </button>
                                                        </div>
                                                    </td>
                                                </>
                                            )}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            </main>
        </div>
    );
}

// =============================================================
// STYLES
// =============================================================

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

    heading: {
        margin: 0,
        fontSize: "25px",
        fontWeight: 800,
    },

    subtitle: {
        margin: "5px 0 0",
        fontSize: "13px",
        opacity: 0.85,
    },

    refreshButton: {
        border: "1px solid rgba(255,255,255,0.6)",
        background: "#fff",
        color: DARK_PURPLE,
        padding: "10px 18px",
        borderRadius: "8px",
        fontWeight: 700,
        cursor: "pointer",
    },

    container: {
        width: "95%",
        maxWidth: "1600px",
        margin: "30px auto",
    },

    titleSection: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: "15px",
        flexWrap: "wrap",
        marginBottom: "25px",
    },

    pageTitle: {
        margin: 0,
        fontSize: "27px",
        color: DARK_PURPLE,
    },

    description: {
        color: "#777",
        margin: "8px 0 0",
    },

    backButton: {
        background: DARK_PURPLE,
        color: "#fff",
        border: "none",
        padding: "11px 18px",
        borderRadius: "8px",
        cursor: "pointer",
        fontWeight: 700,
    },

    summaryGrid: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
        gap: "16px",
        marginBottom: "25px",
    },

    summaryCard: {
        background: "#fff",
        padding: "20px",
        borderRadius: "12px",
        boxShadow: "0 3px 12px rgba(40,20,70,0.07)",
        borderLeft: `4px solid ${PURPLE}`,
    },

    summaryLabel: {
        margin: 0,
        color: "#777",
        fontSize: "14px",
    },

    summaryValue: {
        margin: "12px 0 0",
        color: DARK_PURPLE,
        fontSize: "25px",
    },

    summaryAmount: {
        color: "#168044",
        fontWeight: 700,
        fontSize: "13px",
        margin: "7px 0 0",
    },

    tabsContainer: {
        display: "flex",
        gap: "10px",
        flexWrap: "wrap",
        marginBottom: "18px",
        background: "#fff",
        padding: "10px",
        borderRadius: "12px",
        boxShadow: "0 3px 12px rgba(40,20,70,0.07)",
    },

    tabButton: {
        flex: "1 1 180px",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        gap: "9px",
        padding: "13px 15px",
        border: "1px solid #e5dcef",
        borderRadius: "8px",
        background: "#fff",
        color: DARK_PURPLE,
        fontWeight: 700,
        cursor: "pointer",
        fontSize: "14px",
    },

    activePendingTab: {
        background: "#fff0d5",
        color: "#9a6100",
        borderColor: "#e9c77f",
    },

    activeVerifiedTab: {
        background: "#e4f6e9",
        color: "#176b36",
        borderColor: "#a9d9b7",
    },

    activeRejectedTab: {
        background: "#fde8e8",
        color: "#a52222",
        borderColor: "#efb5b5",
    },

    tabCount: {
        background: "rgba(100,27,194,0.10)",
        padding: "4px 8px",
        borderRadius: "20px",
        fontSize: "12px",
    },

    tableCard: {
        background: "#fff",
        borderRadius: "12px",
        padding: "20px",
        boxShadow: "0 3px 12px rgba(40,20,70,0.07)",
    },

    tableHeader: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: "10px",
        flexWrap: "wrap",
        marginBottom: "18px",
    },

    tableTitle: {
        margin: 0,
        fontSize: "20px",
        color: DARK_PURPLE,
    },

    statusBadge: {
        padding: "7px 12px",
        borderRadius: "20px",
        fontSize: "13px",
        fontWeight: 700,
    },

    pendingBadge: {
        background: "#fff0d5",
        color: "#9a6100",
    },

    verifiedBadge: {
        background: "#e4f6e9",
        color: "#176b36",
    },

    rejectedBadge: {
        background: "#fde8e8",
        color: "#a52222",
    },

    tableWrapper: {
        width: "100%",
        overflowX: "auto",
    },

    table: {
        width: "100%",
        minWidth: "1250px",
        borderCollapse: "collapse",
        fontSize: "13px",
    },

    th: {
        background: "#f2ecfb",
        color: DARK_PURPLE,
        textAlign: "left",
        padding: "13px 11px",
        borderBottom: "2px solid #e4d8f5",
        whiteSpace: "nowrap",
    },

    td: {
        padding: "13px 11px",
        borderBottom: "1px solid #eee",
        verticalAlign: "middle",
    },

    detailLabel: {
        color: PURPLE,
        fontWeight: 700,
        marginBottom: "5px",
    },

    detailValue: {
        color: "#292333",
        overflowWrap: "anywhere",
    },

    mutedText: {
        color: "#888",
    },

    smallText: {
        color: "#888",
        fontSize: "11px",
        marginTop: "5px",
    },

    amount: {
        color: "#168044",
        whiteSpace: "nowrap",
    },

    methodBadge: {
        display: "inline-block",
        background: "#f0e8fc",
        color: DARK_PURPLE,
        padding: "6px 9px",
        borderRadius: "6px",
        fontWeight: 700,
        whiteSpace: "nowrap",
    },

    noteInput: {
        width: "140px",
        minHeight: "55px",
        padding: "8px",
        border: "1px solid #ddd",
        borderRadius: "6px",
        resize: "vertical",
        fontFamily: "inherit",
        fontSize: "12px",
    },

    actionButtons: {
        display: "flex",
        flexDirection: "column",
        gap: "7px",
        minWidth: "95px",
    },

    verifyButton: {
        background: "#198754",
        color: "#fff",
        border: "none",
        padding: "8px 12px",
        borderRadius: "6px",
        cursor: "pointer",
        fontWeight: 700,
    },

    rejectButton: {
        background: "#dc3545",
        color: "#fff",
        border: "none",
        padding: "8px 12px",
        borderRadius: "6px",
        cursor: "pointer",
        fontWeight: 700,
    },

    emptyState: {
        textAlign: "center",
        padding: "55px 15px",
        color: "#777",
    },

    emptyIcon: {
        fontSize: "35px",
        color: "#198754",
        marginBottom: "10px",
    },

    errorMessage: {
        background: "#fde8e8",
        color: "#a52222",
        padding: "13px 16px",
        borderRadius: "8px",
        marginBottom: "18px",
    },

    successMessage: {
        background: "#e4f6e9",
        color: "#176b36",
        padding: "13px 16px",
        borderRadius: "8px",
        marginBottom: "18px",
    },

    analyticsButton: {
    background: DARK_PURPLE,
    color: "#fff",
    border: "none",
    padding: "10px 18px",
    borderRadius: "8px",
    fontWeight: 700,
    cursor: "pointer",
},
};

export default AdminCodDeposits;
