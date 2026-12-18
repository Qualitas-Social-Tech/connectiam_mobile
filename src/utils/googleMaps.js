// Dynamic Google Maps loader
let isLoaded = false;
let isLoading = false;
let loadPromise = null;

export const loadGoogleMaps = () => {
  // Return existing promise if already loading
  if (isLoading && loadPromise) {
    return loadPromise;
  }
  
  // Return resolved promise if already loaded
  if (isLoaded) {
    return Promise.resolve();
  }
  
  isLoading = true;
  
  loadPromise = new Promise((resolve, reject) => {
    // Check if Google Maps is already available
    if (window.google && window.google.maps) {
      isLoaded = true;
      isLoading = false;
      resolve();
      return;
    }
    
    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
    if (!apiKey) {
      isLoading = false;
      loadPromise = null;
      reject(new Error('VITE_GOOGLE_MAPS_API_KEY is not set'));
      return;
    }

    // Create script tag
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places`;
    script.async = true;
    script.defer = true;
    
    // Handle script load success
    script.onload = () => {
      isLoaded = true;
      isLoading = false;
      resolve();
    };
    
    // Handle script load error
    script.onerror = () => {
      isLoading = false;
      loadPromise = null;
      reject(new Error('Failed to load Google Maps API'));
    };
    
    // Add script to head
    document.head.appendChild(script);
  });
  
  return loadPromise;
};

export const isGoogleMapsLoaded = () => {
  return isLoaded && window.google && window.google.maps;
}; 