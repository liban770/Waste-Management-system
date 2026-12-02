import { Toaster as Sonner, toast } from 'sonner';

type ToasterProps = React.ComponentProps<typeof Sonner>;

/** App-wide toast host (shadcn/ui "sonner" component). Use `toast()` to trigger notifications. */
function Toaster(props: ToasterProps) {
  return (
    <Sonner
      position="top-right"
      richColors
      closeButton
      toastOptions={{
        classNames: {
          toast: 'rounded-lg border border-border shadow-md text-sm',
        },
      }}
      {...props}
    />
  );
}

export { Toaster, toast };
