import { X, Sun, Moon, Monitor, Layout, Maximize, Volume2 } from 'lucide-react';
import { useStore } from '@/store/useStore';
import { useAuthStore } from '@/store/useAuthStore';
import { apiClient } from '@/lib/api-client';
import { NOTIFICATION_TONES, playNotificationTone } from '@/lib/notificationSound';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'motion/react';

const colors = [
  { name: 'Sky Blue', value: '#26B1F3' },
  { name: 'Blue', value: '#3b82f6' },
  { name: 'Indigo', value: '#6366f1' },
  { name: 'Violet', value: '#8b5cf6' },
  { name: 'Emerald', value: '#10b981' },
  { name: 'Orange', value: '#f97316' },
  { name: 'Rose', value: '#f43f5e' },
  { name: 'Deep Red', value: '#880808' },
  { name: 'Zinc', value: '#71717a' },
];

export function ThemePanel() {
  const { 
    isRightPanelOpen, 
    toggleRightPanel, 
    mode, 
    setMode, 
    primaryColor, 
    setPrimaryColor,
    density,
    setDensity
  } = useStore();

  const authUser = useAuthStore((state) => state.user);
  const currentTone = authUser?.user_notification_tone || 'chime';

  const updateMode = async (newMode: 'light' | 'dark' | 'system') => {
    setMode(newMode);
    const userId = authUser?.id || authUser?.user_id;
    if (userId) {
      try {
        await apiClient.patch('/api/auth/user/', { id: userId, user_appmode: newMode });
      } catch (e) {
        console.error('Failed to sync user_appmode:', e);
      }
    }
  };

  const updateColor = async (newColor: string) => {
    setPrimaryColor(newColor);
    const userId = authUser?.id || authUser?.user_id;
    if (userId) {
      try {
        await apiClient.patch('/api/auth/user/', { id: userId, user_theme: newColor });
      } catch (e) {
        console.error('Failed to sync user_theme:', e);
      }
    }
  };

  const updateTone = async (newTone: string) => {
    useAuthStore.getState().updateUser({ user_notification_tone: newTone });
    playNotificationTone(newTone);
    const userId = authUser?.id || authUser?.user_id;
    if (userId) {
      try {
        await apiClient.patch('/api/auth/user/', { id: userId, user_notification_tone: newTone });
      } catch (e) {
        console.error('Failed to sync user_notification_tone:', e);
      }
    }
  };

  return (
    <AnimatePresence>
      {isRightPanelOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.5 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black"
            onClick={toggleRightPanel}
          />
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed right-0 top-0 z-50 h-full w-[320px] bg-background border-l shadow-xl"
          >
            <div className="flex flex-col h-full">
              <div className="flex items-center justify-between p-4 border-b">
                <h2 className="text-lg font-semibold">Theme Customizer</h2>
                <Button variant="ghost" size="icon" onClick={toggleRightPanel}>
                  <X className="h-5 w-5" />
                </Button>
              </div>

              <div className="flex-1 p-6 space-y-8 overflow-y-auto min-h-0">
                <section className="space-y-4">
                  <h3 className="text-sm font-medium uppercase tracking-wider text-muted-foreground">Color Mode</h3>
                  <div className="grid grid-cols-3 gap-2">
                    <Button
                      variant={mode === 'light' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => updateMode('light')}
                      className="gap-2"
                    >
                      <Sun className="h-4 w-4" /> Light
                    </Button>
                    <Button
                      variant={mode === 'dark' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => updateMode('dark')}
                      className="gap-2"
                    >
                      <Moon className="h-4 w-4" /> Dark
                    </Button>
                    <Button
                      variant={mode === 'system' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => updateMode('system')}
                      className="gap-2"
                    >
                      <Monitor className="h-4 w-4" /> Sys
                    </Button>
                  </div>
                </section>

                <section className="space-y-4">
                  <h3 className="text-sm font-medium uppercase tracking-wider text-muted-foreground">Primary Color</h3>
                  <div className="grid grid-cols-4 gap-3">
                    {colors.map((color) => (
                      <button
                        key={color.value}
                        onClick={() => updateColor(color.value)}
                        className={cn(
                          "h-10 w-10 rounded-full border-2 transition-transform hover:scale-110",
                          primaryColor === color.value ? "border-foreground" : "border-transparent"
                        )}
                        style={{ backgroundColor: color.value }}
                        title={color.name}
                      />
                    ))}
                  </div>
                </section>

                <section className="space-y-4">
                  <h3 className="text-sm font-medium uppercase tracking-wider text-muted-foreground">Density</h3>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant={density === 'comfortable' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setDensity('comfortable')}
                      className="gap-2"
                    >
                      <Maximize className="h-4 w-4" /> Comfortable
                    </Button>
                    <Button
                      variant={density === 'compact' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setDensity('compact')}
                      className="gap-2"
                    >
                      <Layout className="h-4 w-4" /> Compact
                    </Button>
                  </div>
                </section>
                
                <section className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-medium uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <Volume2 className="h-4 w-4" /> Notification Sound
                    </h3>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => playNotificationTone(currentTone)}
                      title="Play current sound"
                      className="h-6 px-2 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <Volume2 className="h-3.5 w-3.5 mr-1" /> Test
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {NOTIFICATION_TONES.map((tone) => {
                      const isSel = currentTone === tone.id;
                      return (
                        <button
                          key={tone.id}
                          type="button"
                          onClick={() => updateTone(tone.id)}
                          className={cn(
                            "flex items-center justify-between p-2.5 rounded-xl border text-xs font-semibold text-left transition-all cursor-pointer",
                            isSel
                              ? "border-primary bg-primary/10 text-primary shadow-xs ring-1 ring-primary/30"
                              : "border-border bg-card/60 hover:bg-accent text-foreground hover:border-slate-300 dark:hover:border-slate-700"
                          )}
                        >
                          <span className="truncate">{tone.name.replace(' (Default)', '')}</span>
                          <Volume2 className={cn("h-3.5 w-3.5 shrink-0 ml-1.5 opacity-50", isSel && "opacity-100 text-primary")} />
                        </button>
                      );
                    })}
                  </div>
                </section>
                
                <Separator />
                
                <div className="bg-muted p-4 rounded-lg text-xs space-y-2 text-muted-foreground">
                  <p>Changes are applied globally to all components using the color system.</p>
                  <p>Density settings adjust padding and margins for better information density.</p>
                </div>
              </div>

              <div className="p-4 border-t bg-muted/30">
                <Button className="w-full" onClick={toggleRightPanel}>Close Customizer</Button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
