import { Suspense } from "react"
import SignUpSuccessContent from "./sign-up-success-content"

export default function SignUpSuccessPage() {
  return (
    <Suspense fallback={null}>
      <SignUpSuccessContent />
    </Suspense>
  )
}
