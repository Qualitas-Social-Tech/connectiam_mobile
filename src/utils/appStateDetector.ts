import { App } from '@capacitor/app';

class AppStateDetector {
  private isInForeground: boolean = true;

  constructor() {
    this.setupListeners();
  }

  private setupListeners() {
    // Listen for app state changes
    App.addListener('appStateChange', ({ isActive }) => {
      this.isInForeground = isActive;
    });

    // Initialize with current state
    App.getState().then(state => {
      this.isInForeground = state.isActive;
    });
  }

  public getIsInForeground(): boolean {
    return this.isInForeground;
  }
}

// Create singleton instance
export const appStateDetector = new AppStateDetector();

// Export helper method
export const isAppInForeground = (): boolean => {
  return appStateDetector.getIsInForeground();
}; 