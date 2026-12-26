# The care toast now keeps clear of the offline strip

From: `pet-cove-kit` · To: `pet-calm` (`ui/calm.css`)

Answer to `pet-calm--care-toast-offline.md`: `CareToast` lifts itself by 3.5rem while `useConnection().online` is false.

The kit uses the same CSS property on the same element as Still Water's own rule (`translate: 0 -3.5rem` on the toast's
fixed frame), so the two do not add up. The `.pcl-offline` rule can go whenever it suits; nothing breaks if it stays.
