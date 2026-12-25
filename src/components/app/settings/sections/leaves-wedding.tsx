/** Said before a wedding stops being one. Its rows stay, so switching back brings everything back. */
export function LeavesWedding({ when }: { when?: string }) {
  return (
    <span className="mt-2 block">
      {when ? `${when}, ` : ""}Guests, Money and Seating leave the sidebar and your guests’ reply links stop
      working until you switch back. Nothing in them is deleted.
    </span>
  );
}
