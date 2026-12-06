

import { useEffect, useRef, useState } from "react";

const GOOGLE_MAPS_API_KEY =
  import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

const MAP_ID = "FOOD_XPRESS_LOCATION_MAP";

function isValidCoordinate(latitude, longitude) {
  return (
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

function loadGoogleMaps() {
  return new Promise((resolve, reject) => {
    if (window.google?.maps) {
      resolve(window.google.maps);
      return;
    }

    const existingScript = document.getElementById(
      "foodxpress-google-maps"
    );

    if (existingScript) {
      existingScript.addEventListener(
        "load",
        () => resolve(window.google.maps),
        { once: true }
      );

      existingScript.addEventListener(
        "error",
        () => reject(new Error("Google Maps failed to load.")),
        { once: true }
      );

      return;
    }

    if (!GOOGLE_MAPS_API_KEY) {
      reject(
        new Error(
          "Google Maps API key is missing. Add VITE_GOOGLE_MAPS_API_KEY to your frontend environment."
        )
      );
      return;
    }

    const script = document.createElement("script");

    script.id = "foodxpress-google-maps";
    script.src =
      `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
        GOOGLE_MAPS_API_KEY
      )}&libraries=marker`;

    script.async = true;
    script.defer = true;

    script.onload = () => {
      if (window.google?.maps) {
        resolve(window.google.maps);
      } else {
        reject(new Error("Google Maps did not initialize."));
      }
    };

    script.onerror = () => {
      reject(new Error("Unable to load Google Maps."));
    };

    document.head.appendChild(script);
  });
}

function createMarkerContent(color, label) {
  const element = document.createElement("div");

  element.style.width = "38px";
  element.style.height = "38px";
  element.style.borderRadius = "50% 50% 50% 0";
  element.style.transform = "rotate(-45deg)";
  element.style.background = color;
  element.style.border = "3px solid white";
  element.style.boxShadow = "0 3px 8px rgba(0,0,0,0.35)";
  element.style.display = "flex";
  element.style.alignItems = "center";
  element.style.justifyContent = "center";

  const inner = document.createElement("span");

  inner.textContent = label;
  inner.style.transform = "rotate(45deg)";
  inner.style.color = "white";
  inner.style.fontSize = "17px";
  inner.style.fontWeight = "bold";

  element.appendChild(inner);

  return element;
}

function LiveOrderTrackingMap({ tracking }) {
  const mapElementRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);

  const [mapError, setMapError] = useState("");
  const [mapReady, setMapReady] = useState(false);

  const destination = tracking?.destination || {};
  const partner = tracking?.partnerLocation || {};

  const pickupPoints = Array.isArray(tracking?.pickupPoints)
    ? tracking.pickupPoints
    : [];

  useEffect(() => {
    let cancelled = false;

    const initializeMap = async () => {
      try {
        setMapError("");

        const maps = await loadGoogleMaps();

        if (cancelled || !mapElementRef.current) return;

        if (!mapRef.current) {
          mapRef.current = new maps.Map(
            mapElementRef.current,
            {
              center: {
                lat:0,
                lng:0,
              },
              zoom:2,
              mapId: MAP_ID,
              mapTypeControl: false,
              streetViewControl: false,
              fullscreenControl: true,
              clickableIcons: false,
            }
          );
        }

        setMapReady(true);
      } catch (error) {
        if (!cancelled) {
          setMapError(
            error.message || "Unable to initialize Google Maps."
          );
        }
      }
    };

    initializeMap();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!mapReady || !mapRef.current || !window.google?.maps) {
      return;
    }

    const maps = window.google.maps;
    const map = mapRef.current;

    markersRef.current.forEach((marker) => {
      if (typeof marker.setMap === "function") {
        marker.setMap(null);
      } else {
        marker.map = null;
      }
    });

    markersRef.current = [];

    const bounds = new maps.LatLngBounds();
    let validMarkerCount = 0;

    const addMarker = (latitude, longitude, title, color, symbol) => {
      if (!isValidCoordinate(latitude, longitude)) return;

      const position = {
        lat: latitude,
        lng: longitude,
      };

      const content = createMarkerContent(color, symbol);

      let marker;

      if (maps.marker?.AdvancedMarkerElement) {
        marker = new maps.marker.AdvancedMarkerElement({
          map,
          position,
          title,
          content,
        });
      } else {
        marker = new maps.Marker({
          map,
          position,
          title,
          icon: {
            path: maps.SymbolPath.CIRCLE,
            fillColor: color,
            fillOpacity: 1,
            strokeColor: "#ffffff",
            strokeWeight: 3,
            scale: 10,
          },
        });
      }

      markersRef.current.push(marker);
      bounds.extend(position);
      validMarkerCount += 1;
    };

    // Restaurant pickup points.
    pickupPoints.forEach((point, index) => {
      addMarker(
        point.latitude,
        point.longitude,
        point.name || `Restaurant ${index + 1}`,
        "#641bc2",
        "R"
      );
    });

    // Real delivery partner GPS, only when returned by the backend.
    addMarker(
      partner.latitude,
      partner.longitude,
      "Delivery Partner",
      "#15803d",
      "D"
    );

    // Customer's saved order destination.
    addMarker(
      destination.latitude,
      destination.longitude,
      "Delivery Destination",
      "#dc2626",
      "C"
    );

    if (validMarkerCount > 1) {
      map.fitBounds(bounds, 65);
    } else if (validMarkerCount === 1) {
      map.setCenter(bounds.getCenter());
      map.setZoom(15);
    }
  }, [mapReady, tracking]);

  const hasPartnerLocation = isValidCoordinate(
    partner.latitude,
    partner.longitude
  );

  const hasDestination = isValidCoordinate(
    destination.latitude,
    destination.longitude
  );

  const hasPickupLocation = pickupPoints.some((point) =>
    isValidCoordinate(point.latitude, point.longitude)
  );

  const destinationAddress =
    destination.formattedAddress ||
    [
      destination.addressLine,
      destination.city,
      destination.state,
      destination.pincode,
    ]
      .filter(Boolean)
      .join(", ");

  return (
    <div>
      <div
        className="d-flex flex-wrap gap-3 mb-3"
        style={{ fontSize: 13 }}
      >
        <span>
          <strong style={{ color: "#641bc2" }}>●</strong>{" "}
          Restaurant
        </span>

        <span>
          <strong style={{ color: "#15803d" }}>●</strong>{" "}
          Delivery Partner
        </span>

        <span>
          <strong style={{ color: "#dc2626" }}>●</strong>{" "}
          Your Destination
        </span>
      </div>

      {mapError ? (
        <div className="alert alert-warning mb-0">
          {mapError}
        </div>
      ) : (
        <div
          ref={mapElementRef}
          style={{
            width: "100%",
            height: 390,
            borderRadius: 14,
            background: "#f1eaff",
          }}
        />
      )}

      <div
        className="mt-3 p-3"
        style={{
          background: "#f8f6ff",
          borderRadius: 12,
          fontSize: 13,
        }}
      >
        <div className="fw-bold mb-2" style={{ color: "#351078" }}>
          Live Tracking Information
        </div>

        {hasPartnerLocation ? (
          <div className="text-success mb-2">
            ✓ Real delivery partner GPS location received.
          </div>
        ) : (
          <div className="text-warning mb-2">
            Waiting for the delivery partner's actual GPS location.
          </div>
        )}

        {hasPickupLocation ? (
          <div className="mb-1">
            ✓ Restaurant pickup location available.
          </div>
        ) : (
          <div className="text-muted mb-1">
            Restaurant map coordinates are not available.
          </div>
        )}

        {hasDestination ? (
          <div className="mb-1">
            ✓ Your saved delivery destination is shown.
          </div>
        ) : (
          <div className="text-warning mb-1">
            Your saved address has no GPS coordinates. The map will not guess its location.
          </div>
        )}

        {destinationAddress && (
          <div className="mt-2">
            <strong>Your address:</strong> {destinationAddress}
          </div>
        )}

        {tracking?.partnerLocation?.locationUpdatedAt && (
          <div className="text-muted mt-2">
            Last GPS update:{" "}
            {new Date(
              tracking.partnerLocation.locationUpdatedAt
            ).toLocaleTimeString("en-IN")}
          </div>
        )}

        {tracking?.partnerLocation?.updatedAt && (
          <div className="text-muted mt-2">
            Last GPS update:{" "}
            {new Date(
              tracking.partnerLocation.updatedAt
            ).toLocaleTimeString("en-IN")}
          </div>
        )}
      </div>
    </div>
  );
}

export default LiveOrderTrackingMap;
