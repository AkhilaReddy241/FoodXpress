
import React, {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import { Client } from "@stomp/stompjs";

const API_BASE_URL = import.meta.env.DEV
  ? "http://localhost:8080"
  : "https://foodxpress-fmpb.onrender.com";

const WS_URL = import.meta.env.DEV
  ? "ws://localhost:8080/ws"
  : "wss://foodxpress-fmpb.onrender.com/ws";

const PURPLE = "#641bc2";
const DARK_PURPLE = "#351078";

const CLOSED_STATUSES = [
  "DELIVERED",
  "COMPLETED",
  "CANCELLED",
  "CANCELED",
  "REJECTED",
  "REFUNDED",
];

const normalizeStatus = (status) =>
  String(status || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_");

const isConversationReadOnly = (conversation) => {
  if (!conversation) return true;

  return CLOSED_STATUSES.includes(
    normalizeStatus(
      conversation.orderStatus || conversation.status
    )
  );
};

function DeliveryPartnerChat() {
  const navigate = useNavigate();

  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messageText, setMessageText] = useState("");
  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState("");
  const [sending, setSending] = useState(false);

  const stompClientRef = useRef(null);
  const selectedConversationRef = useRef(null);
  const imageInputRef = useRef(null);

  const deliveryPartnerToken =
    localStorage.getItem("deliveryPartnerToken");

  const deliveryPartnerId =
    localStorage.getItem("deliveryPartnerId");

  const deliveryPartnerName =
    localStorage.getItem("deliveryPartnerName") ||
    "Delivery Partner";

  const readOnly = isConversationReadOnly(
    selectedConversation
  );

  // =========================================================
  // AUTHENTICATION
  // =========================================================

  const handleAuthFailure = () => {
    localStorage.removeItem("deliveryPartnerToken");
    localStorage.removeItem("deliveryPartnerId");
    localStorage.removeItem("deliveryPartnerName");
    localStorage.removeItem("deliveryPartnerEmail");

    navigate("/delivery/login");
  };

  const authenticatedFetch = async (url, options = {}) => {
    return fetch(url, {
      ...options,
      headers: {
        ...(options.headers || {}),
        Authorization: `Bearer ${deliveryPartnerToken}`,
        "Content-Type": "application/json",
      },
    });
  };

  // =========================================================
  // LOAD CONVERSATIONS
  // =========================================================

  const loadConversations = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await authenticatedFetch(
        `${API_BASE_URL}/api/chat/delivery/conversations`
      );

      if (
        response.status === 401 ||
        response.status === 403
      ) {
        handleAuthFailure();
        return;
      }

      if (!response.ok) {
        throw new Error(
          "Unable to load customer chats."
        );
      }

      const data = await response.json();

      const list = Array.isArray(data) ? data : [];

      setConversations(list);

      // Refresh the selected conversation's order status.
      // This updates read-only mode after delivery.
      setSelectedConversation((current) => {
        if (!current) return current;

        const updated = list.find(
          (item) =>
            Number(item.id) === Number(current.id)
        );

        if (!updated) return current;

        selectedConversationRef.current = updated;

        return updated;
      });
    } catch (err) {
      console.error("Load delivery chats error:", err);

      setError(
        err.message || "Unable to load customer chats."
      );
    } finally {
      setLoading(false);
    }
  };

  // =========================================================
  // LOAD MESSAGES
  // =========================================================

  const loadMessages = async (conversationId) => {
    try {
      setMessagesLoading(true);
      setError("");

      const response = await authenticatedFetch(
        `${API_BASE_URL}/api/chat/conversations/${conversationId}/messages`
      );

      if (
        response.status === 401 ||
        response.status === 403
      ) {
        handleAuthFailure();
        return;
      }

      if (!response.ok) {
        throw new Error("Unable to load messages.");
      }

      const data = await response.json();

      setMessages(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Load messages error:", err);

      setError(
        err.message || "Unable to load messages."
      );
    } finally {
      setMessagesLoading(false);
    }
  };

  // =========================================================
  // WEBSOCKET
  // =========================================================

  const connectWebSocket = () => {
    if (!deliveryPartnerToken) return;

    if (
      stompClientRef.current &&
      stompClientRef.current.active
    ) {
      return;
    }

    const client = new Client({
      brokerURL: WS_URL,

      connectHeaders: {
        Authorization: `Bearer ${deliveryPartnerToken}`,
      },

      reconnectDelay: 5000,
      debug: () => {},

      onConnect: () => {
        console.log(
          "Delivery Partner WebSocket connected."
        );

        client.subscribe(
          "/user/queue/chat",
          (message) => {
            try {
              const receivedMessage = JSON.parse(
                message.body
              );

              const currentConversation =
                selectedConversationRef.current;

              if (!currentConversation) {
                loadConversations();
                return;
              }

              if (
                Number(receivedMessage.conversationId) !==
                Number(currentConversation.id)
              ) {
                loadConversations();
                return;
              }

              setMessages((previousMessages) => {
                const exists = previousMessages.some(
                  (item) =>
                    Number(item.id) ===
                    Number(receivedMessage.id)
                );

                if (exists) return previousMessages;

                return [
                  ...previousMessages,
                  receivedMessage,
                ];
              });

              loadConversations();
            } catch (err) {
              console.error(
                "Unable to process chat message:",
                err
              );
            }
          }
        );

        client.subscribe(
          "/user/queue/chat-error",
          (message) => {
            try {
              const errorData = JSON.parse(message.body);

              setError(
                errorData.message ||
                  "Unable to send message."
              );
            } catch {
              setError("Unable to send message.");
            }
          }
        );
      },

      onStompError: (frame) => {
        console.error("STOMP error:", frame);
        setError("Chat connection error.");
      },

      onWebSocketError: (err) => {
        console.error("WebSocket error:", err);
        setError("Unable to connect to chat.");
      },
    });

    stompClientRef.current = client;
    client.activate();
  };

  // =========================================================
  // INITIAL LOAD AND CLEANUP
  // =========================================================

  useEffect(() => {
    if (!deliveryPartnerToken) {
      navigate("/delivery/login");
      return;
    }

    loadConversations();

    const refreshInterval = setInterval(() => {
      loadConversations();
    }, 10000);

    return () => {
      clearInterval(refreshInterval);

      if (stompClientRef.current) {
        stompClientRef.current.deactivate();
        stompClientRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!deliveryPartnerToken) return;

    connectWebSocket();

    return () => {
      if (stompClientRef.current) {
        stompClientRef.current.deactivate();
        stompClientRef.current = null;
      }
    };
  }, [deliveryPartnerToken]);

  // =========================================================
  // OPEN CONVERSATION
  // =========================================================

  const openConversation = async (conversation) => {
    setSelectedConversation(conversation);

    selectedConversationRef.current = conversation;

    setMessages([]);
    setMessageText("");
    setError("");

    clearSelectedImage();

    await loadMessages(conversation.id);
  };

  // =========================================================
  // IMAGE UPLOAD
  // =========================================================

  const uploadChatImage = async (file) => {
    if (!file) return null;

    if (!file.type.startsWith("image/")) {
      throw new Error("Please select an image file.");
    }

    if (file.size > 10 * 1024 * 1024) {
      throw new Error(
        "Image size must be 10 MB or less."
      );
    }

    const formData = new FormData();

    formData.append("image", file);

    const response = await fetch(
      `${API_BASE_URL}/api/chat/upload-image`,
      {
        method: "POST",

        headers: {
          Authorization: `Bearer ${deliveryPartnerToken}`,
        },

        body: formData,
      }
    );

    if (
      response.status === 401 ||
      response.status === 403
    ) {
      handleAuthFailure();
      return null;
    }

    let data = {};

    try {
      data = await response.json();
    } catch {
      data = {};
    }

    if (!response.ok) {
      throw new Error(
        data.message || "Unable to upload image."
      );
    }

    if (!data.imageUrl) {
      throw new Error(
        "Image uploaded, but image URL was not returned."
      );
    }

    return data.imageUrl;
  };

  // =========================================================
  // SEND MESSAGE
  // =========================================================

  const sendMessage = async () => {
    // Frontend protection for completed orders.
    if (isConversationReadOnly(selectedConversation)) {
      setError(
        "This order is completed. Chat is now read-only."
      );
      return;
    }

    const text = messageText.trim();

    const hasText = text.length > 0;
    const hasImage = Boolean(selectedImage);

    if (!hasText && !hasImage) {
      setError(
        "Please enter a message or select an image."
      );
      return;
    }

    if (!selectedConversation) {
      setError(
        "Please select a customer conversation."
      );
      return;
    }

    const client = stompClientRef.current;

    if (!client || !client.connected) {
      setError(
        "Chat is not connected. Please wait a moment and try again."
      );
      return;
    }

    try {
      setSending(true);
      setError("");

      let imageUrl = null;

      if (selectedImage) {
        imageUrl = await uploadChatImage(selectedImage);
      }

      if (!imageUrl && !hasText) {
        throw new Error("Unable to send the image.");
      }

      // Check again before publishing.
      if (isConversationReadOnly(selectedConversationRef.current)) {
        setError(
          "This order is completed. Chat is now read-only."
        );
        return;
      }

      client.publish({
        destination: "/app/chat.send",

        body: JSON.stringify({
          conversationId: selectedConversation.id,
          orderId: selectedConversation.orderId,
          recipientId: selectedConversation.customerId,
          recipientRole: "CUSTOMER",
          message: text,
          imageUrl: imageUrl,
        }),
      });

      setMessageText("");
      clearSelectedImage();
    } catch (err) {
      console.error("Send message error:", err);

      setError(
        err.message || "Unable to send message."
      );
    } finally {
      setSending(false);
    }
  };

  // =========================================================
  // INPUT HANDLERS
  // =========================================================

  const handleKeyDown = (event) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey
    ) {
      event.preventDefault();

      if (!sending && !readOnly) {
        sendMessage();
      }
    }
  };

  const handleCameraClick = () => {
    if (readOnly) return;

    imageInputRef.current?.click();
  };

  const handleImageSelected = (event) => {
    if (readOnly) {
      event.target.value = "";
      return;
    }

    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select an image file.");
      event.target.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError(
        "Image size must be 10 MB or less."
      );
      event.target.value = "";
      return;
    }

    setError("");
    setSelectedImage(file);

    const previewUrl = URL.createObjectURL(file);

    setImagePreviewUrl(previewUrl);
  };

  const clearSelectedImage = () => {
    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
    }

    setSelectedImage(null);
    setImagePreviewUrl("");

    if (imageInputRef.current) {
      imageInputRef.current.value = "";
    }
  };

  // =========================================================
  // DISPLAY HELPERS
  // =========================================================

  const formatTime = (value) => {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "";
    }

    return date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getCustomerName = (conversation) => {
    return (
      conversation.customerName ||
      conversation.customer?.name ||
      "Customer"
    );
  };

  const getOrderStatus = (conversation) => {
    return normalizeStatus(
      conversation?.orderStatus ||
      conversation?.status ||
      "UNKNOWN"
    );
  };

  // =========================================================
  // RENDER
  // =========================================================

  return (
    <div style={styles.page}>
      {/* NAVBAR */}

      <nav style={styles.navbar}>
        <Link
          to="/delivery/dashboard"
          style={styles.brand}
        >
          ♨ Food Xpress
        </Link>

        <div style={styles.navLinks}>
          <Link
            to="/delivery/dashboard"
            style={styles.navLink}
          >
            Dashboard
          </Link>

          <Link
            to="/delivery/orders"
            style={styles.navLink}
          >
            Available Orders
          </Link>

          <Link
            to="/delivery/my-deliveries"
            style={styles.navLink}
          >
            My Deliveries
          </Link>

          <span style={styles.activeLink}>
            Chat
          </span>

          <button
            type="button"
            onClick={loadConversations}
            disabled={loading}
            style={styles.refreshButton}
          >
            ↻ Refresh
          </button>
        </div>
      </nav>

      {/* MAIN */}

      <main style={styles.container}>
        <div style={styles.headingSection}>
          <div>
            <h1 style={styles.heading}>
              Customer Chat
            </h1>

            <p style={styles.subtitle}>
              Chat with customers about their delivery orders.
            </p>
          </div>

          <div style={styles.partnerBadge}>
            🚴 {deliveryPartnerName}
          </div>
        </div>

        {error && (
          <div style={styles.error}>
            {error}
          </div>
        )}

        <div style={styles.chatLayout}>
          {/* CONVERSATIONS */}

          <div style={styles.conversationPanel}>
            <div style={styles.panelHeader}>
              Customer Chats
            </div>

            <div style={styles.conversationList}>
              {loading ? (
                <div style={styles.emptyPanel}>
                  Loading customer chats...
                </div>
              ) : conversations.length === 0 ? (
                <div style={styles.emptyPanel}>
                  <div style={styles.emptyIcon}>
                    💬
                  </div>

                  <strong>
                    No customer chats yet
                  </strong>

                  <p>
                    Chats for orders assigned to you will appear here.
                  </p>
                </div>
              ) : (
                conversations.map((conversation) => {
                  const conversationReadOnly =
                    isConversationReadOnly(conversation);

                  return (
                    <button
                      key={conversation.id}
                      type="button"
                      onClick={() =>
                        openConversation(conversation)
                      }
                      style={{
                        ...styles.conversationButton,
                        background:
                          selectedConversation?.id === conversation.id
                            ? "#f0e7ff"
                            : "#fff",
                      }}
                    >
                      <div style={styles.customerName}>
                        {getCustomerName(conversation)}
                      </div>

                      <div style={styles.orderText}>
                        Order #{conversation.orderId}
                      </div>

                      <div style={styles.roleText}>
                        Delivery Customer
                      </div>

                      <div
                        style={{
                          ...styles.statusBadge,
                          background: conversationReadOnly
                            ? "#f1eeee"
                            : "#e6f7eb",
                          color: conversationReadOnly
                            ? "#777"
                            : "#18733a",
                        }}
                      >
                        {conversationReadOnly
                          ? "🔒 Read only"
                          : `● ${getOrderStatus(conversation)}`}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* CHAT */}

          <div style={styles.chatPanel}>
            {!selectedConversation ? (
              <div style={styles.noConversation}>
                <div style={styles.bigIcon}>
                  💬
                </div>

                <h2>Select a customer</h2>

                <p>
                  Choose an assigned order to start chatting with the customer.
                </p>
              </div>
            ) : (
              <>
                {/* HEADER */}

                <div style={styles.chatHeader}>
                  <div>
                    <div style={styles.chatCustomerName}>
                      {getCustomerName(selectedConversation)}
                    </div>

                    <div style={styles.chatOrder}>
                      Order #{selectedConversation.orderId}
                    </div>

                    <div style={styles.chatOrder}>
                      Status: {getOrderStatus(selectedConversation)}
                    </div>
                  </div>

                  <div
                    style={{
                      ...styles.liveBadge,
                      background: readOnly
                        ? "rgba(255,255,255,0.12)"
                        : "rgba(255,255,255,0.16)",
                    }}
                  >
                    {readOnly ? "🔒 Read only" : "● Chat"}
                  </div>
                </div>

                {/* MESSAGES */}

                <div style={styles.messagesArea}>
                  {messagesLoading ? (
                    <div style={styles.loadingMessages}>
                      Loading messages...
                    </div>
                  ) : messages.length === 0 ? (
                    <div style={styles.noMessages}>
                      <div style={{ fontSize: "42px" }}>
                        👋
                      </div>

                      <p>No messages yet.</p>

                      <span>
                        {readOnly
                          ? "This conversation is read-only."
                          : "Send a message to contact the customer."}
                      </span>
                    </div>
                  ) : (
                    <div style={styles.messageList}>
                      {messages.map((message) => {
                        const isMine =
                          message.senderRole === "DELIVERY_PARTNER" &&
                          Number(message.senderId) ===
                            Number(deliveryPartnerId);

                        const imageUrl = message.imageUrl
                          ? message.imageUrl.startsWith("http")
                            ? message.imageUrl
                            : `${API_BASE_URL}${message.imageUrl}`
                          : "";

                        return (
                          <div
                            key={message.id}
                            style={{
                              display: "flex",
                              justifyContent: isMine
                                ? "flex-end"
                                : "flex-start",
                            }}
                          >
                            <div
                              style={{
                                ...styles.messageBubble,
                                background: isMine
                                  ? PURPLE
                                  : "#fff",
                                color: isMine
                                  ? "#fff"
                                  : DARK_PURPLE,
                                border: isMine
                                  ? "none"
                                  : "1px solid #e5dcf0",
                                borderRadius: isMine
                                  ? "18px 18px 4px 18px"
                                  : "18px 18px 18px 4px",
                              }}
                            >
                              {imageUrl && (
                                <a
                                  href={imageUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  <img
                                    src={imageUrl}
                                    alt="Chat attachment"
                                    style={styles.chatImage}
                                  />
                                </a>
                              )}

                              {message.message &&
                                message.message.trim() && (
                                  <div style={styles.messageText}>
                                    {message.message}
                                  </div>
                                )}

                              <div style={styles.messageTime}>
                                {formatTime(message.createdAt)}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* IMAGE PREVIEW */}

                {selectedImage && !readOnly && (
                  <div style={styles.imagePreviewContainer}>
                    <img
                      src={imagePreviewUrl}
                      alt="Selected"
                      style={styles.previewImage}
                    />

                    <div style={styles.previewInfo}>
                      <strong>{selectedImage.name}</strong>
                      <span>Ready to send</span>
                    </div>

                    <button
                      type="button"
                      onClick={clearSelectedImage}
                      disabled={sending}
                      style={styles.removeImageButton}
                    >
                      ×
                    </button>
                  </div>
                )}

                {/* INPUT OR READ-ONLY MESSAGE */}

                {readOnly ? (
                  <div style={styles.readOnlyNotice}>
                    <div style={{ fontSize: "24px" }}>
                      🔒
                    </div>

                    <strong>
                      This order is completed.
                    </strong>

                    <span>
                      Chat is now read-only. You can view previous messages,
                      but cannot send new messages.
                    </span>
                  </div>
                ) : (
                  <div style={styles.inputArea}>
                    <input
                      ref={imageInputRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      style={{ display: "none" }}
                      onChange={handleImageSelected}
                    />

                    <button
                      type="button"
                      onClick={handleCameraClick}
                      disabled={sending}
                      style={styles.cameraButton}
                      title="Take or select an image"
                    >
                      📷
                    </button>

                    <textarea
                      value={messageText}
                      onChange={(event) =>
                        setMessageText(event.target.value)
                      }
                      onKeyDown={handleKeyDown}
                      placeholder="Type a message to the customer..."
                      rows={2}
                      disabled={sending}
                      style={styles.textarea}
                    />

                    <button
                      type="button"
                      onClick={sendMessage}
                      disabled={sending}
                      style={styles.sendButton}
                    >
                      {sending ? "Sending..." : "Send"}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </main>

      {/* FOOTER */}

      <footer style={styles.footer}>
        © 2026 Food Xpress. All rights reserved.
      </footer>
    </div>
  );
}

// =========================================================
// STYLES
// =========================================================

const styles = {
  page: {
    minHeight: "100vh",
    background: "#f7f3fb",
    fontFamily: "Arial, sans-serif",
    display: "flex",
    flexDirection: "column",
  },

  navbar: {
    background: DARK_PURPLE,
    color: "#fff",
    padding: "14px 24px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: "12px",
  },

  brand: {
    color: "#fff",
    textDecoration: "none",
    fontSize: "22px",
    fontWeight: "700",
  },

  navLinks: {
    display: "flex",
    alignItems: "center",
    gap: "18px",
    flexWrap: "wrap",
  },

  navLink: {
    color: "#fff",
    textDecoration: "none",
    fontSize: "14px",
  },

  activeLink: {
    color: "#fff",
    fontSize: "14px",
    fontWeight: "700",
    borderBottom: "2px solid #fff",
    paddingBottom: "3px",
  },

  refreshButton: {
    border: "1px solid #fff",
    background: "transparent",
    color: "#fff",
    padding: "8px 14px",
    borderRadius: "8px",
    cursor: "pointer",
  },

  container: {
    flex: 1,
    width: "100%",
    maxWidth: "1400px",
    margin: "0 auto",
    padding: "28px 24px",
    boxSizing: "border-box",
  },

  headingSection: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "15px",
    flexWrap: "wrap",
    marginBottom: "22px",
  },

  heading: {
    color: DARK_PURPLE,
    margin: 0,
    fontSize: "30px",
  },

  subtitle: {
    color: "#6d6178",
    margin: "8px 0 0",
  },

  partnerBadge: {
    background: "#eee4ff",
    color: PURPLE,
    padding: "10px 16px",
    borderRadius: "20px",
    fontWeight: "700",
  },

  error: {
    background: "#fff0f0",
    border: "1px solid #ffcccc",
    color: "#a00000",
    padding: "12px 15px",
    borderRadius: "8px",
    marginBottom: "15px",
  },

  chatLayout: {
    display: "grid",
    gridTemplateColumns: "320px minmax(0, 1fr)",
    gap: "20px",
    minHeight: "650px",
  },

  conversationPanel: {
    background: "#fff",
    borderRadius: "14px",
    border: "1px solid #e8def1",
    overflow: "hidden",
    boxShadow: "0 4px 15px rgba(53,16,120,0.08)",
  },

  panelHeader: {
    background: PURPLE,
    color: "#fff",
    padding: "16px",
    fontWeight: "700",
  },

  conversationList: {
    maxHeight: "600px",
    overflowY: "auto",
  },

  conversationButton: {
    width: "100%",
    textAlign: "left",
    border: "none",
    borderBottom: "1px solid #eee",
    padding: "15px",
    cursor: "pointer",
  },

  customerName: {
    color: DARK_PURPLE,
    fontWeight: "700",
    fontSize: "15px",
  },

  orderText: {
    color: "#777",
    fontSize: "13px",
    marginTop: "5px",
  },

  roleText: {
    color: "#999",
    fontSize: "12px",
    marginTop: "3px",
  },

  statusBadge: {
    display: "inline-block",
    marginTop: "8px",
    padding: "5px 9px",
    borderRadius: "12px",
    fontSize: "11px",
    fontWeight: "700",
  },

  emptyPanel: {
    padding: "30px 20px",
    textAlign: "center",
    color: "#777",
  },

  emptyIcon: {
    fontSize: "40px",
    marginBottom: "10px",
  },

  chatPanel: {
    background: "#fff",
    borderRadius: "14px",
    border: "1px solid #e8def1",
    boxShadow: "0 4px 15px rgba(53,16,120,0.08)",
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
    overflow: "hidden",
  },

  noConversation: {
    flex: 1,
    minHeight: "650px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    color: "#777",
    padding: "30px",
  },

  bigIcon: {
    fontSize: "55px",
    marginBottom: "10px",
  },

  chatHeader: {
    background: PURPLE,
    color: "#fff",
    padding: "16px 20px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "10px",
  },

  chatCustomerName: {
    fontWeight: "700",
    fontSize: "17px",
  },

  chatOrder: {
    fontSize: "12px",
    opacity: 0.9,
    marginTop: "4px",
  },

  liveBadge: {
    background: "rgba(255,255,255,0.16)",
    borderRadius: "20px",
    padding: "7px 11px",
    fontSize: "12px",
    fontWeight: "700",
  },

  messagesArea: {
    flex: 1,
    minHeight: "450px",
    maxHeight: "550px",
    overflowY: "auto",
    padding: "20px",
    background: "#faf8fc",
  },

  loadingMessages: {
    textAlign: "center",
    color: "#777",
    padding: "30px",
  },

  noMessages: {
    height: "100%",
    minHeight: "400px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    color: "#777",
    textAlign: "center",
  },

  messageList: {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
  },

  messageBubble: {
    maxWidth: "70%",
    padding: "10px 14px",
    wordBreak: "break-word",
    boxShadow: "0 2px 6px rgba(0,0,0,0.05)",
  },

  chatImage: {
    display: "block",
    width: "100%",
    maxWidth: "280px",
    maxHeight: "320px",
    objectFit: "cover",
    borderRadius: "10px",
    cursor: "pointer",
    marginBottom: "8px",
  },

  messageText: {
    fontSize: "14px",
    lineHeight: "1.5",
  },

  messageTime: {
    fontSize: "10px",
    opacity: 0.7,
    marginTop: "5px",
    textAlign: "right",
  },

  imagePreviewContainer: {
    padding: "10px 15px",
    background: "#f5effb",
    borderTop: "1px solid #eadff3",
    display: "flex",
    alignItems: "center",
    gap: "12px",
  },

  previewImage: {
    width: "60px",
    height: "60px",
    objectFit: "cover",
    borderRadius: "8px",
    border: "1px solid #d9c8e8",
  },

  previewInfo: {
    flex: 1,
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    gap: "3px",
    color: DARK_PURPLE,
    fontSize: "13px",
  },

  removeImageButton: {
    border: "none",
    background: "transparent",
    color: "#a00000",
    fontSize: "22px",
    cursor: "pointer",
  },

  inputArea: {
    padding: "14px",
    borderTop: "1px solid #e5dcf0",
    display: "flex",
    gap: "10px",
    alignItems: "flex-end",
  },

  readOnlyNotice: {
    padding: "18px",
    background: "#f5effb",
    borderTop: "1px solid #e5dcf0",
    color: DARK_PURPLE,
    textAlign: "center",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "6px",
  },

  cameraButton: {
    width: "48px",
    height: "48px",
    minWidth: "48px",
    border: "1px solid #d9c8e8",
    borderRadius: "10px",
    background: "#f5effb",
    color: DARK_PURPLE,
    fontSize: "21px",
    cursor: "pointer",
  },

  textarea: {
    flex: 1,
    resize: "none",
    border: "1px solid #d9c8e8",
    borderRadius: "10px",
    padding: "12px",
    outline: "none",
    fontSize: "14px",
    fontFamily: "Arial, sans-serif",
  },

  sendButton: {
    height: "48px",
    minWidth: "85px",
    padding: "0 20px",
    border: "none",
    borderRadius: "10px",
    background: PURPLE,
    color: "#fff",
    cursor: "pointer",
    fontWeight: "700",
  },

  footer: {
    background: DARK_PURPLE,
    color: "#fff",
    textAlign: "center",
    padding: "16px",
    marginTop: "20px",
  },
};

export default DeliveryPartnerChat;
