const defaultLogoUrl = "/kiya-learning-logo.jpg"

function getColor(hex, fallback) {
  const value = /^#[\da-f]{6}$/i.test(hex || "") ? hex : fallback
  return [
    Number.parseInt(value.slice(1, 3), 16),
    Number.parseInt(value.slice(3, 5), 16),
    Number.parseInt(value.slice(5, 7), 16),
  ]
}

function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.crossOrigin = "anonymous"
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas")
        canvas.width = image.naturalWidth
        canvas.height = image.naturalHeight
        const context = canvas.getContext("2d")
        if (!context) throw new Error("Could not prepare the company logo for the certificate.")
        context.drawImage(image, 0, 0)
        resolve({
          data: canvas.toDataURL("image/jpeg", 0.92),
          width: image.naturalWidth,
          height: image.naturalHeight,
        })
      } catch (error) {
        reject(error)
      }
    }
    image.onerror = () => reject(new Error("The company logo could not be loaded."))
    image.src = new URL(source, window.location.origin).toString()
  })
}

async function loadCompanyLogo(logoUrl) {
  const source = logoUrl || defaultLogoUrl
  try {
    return await loadImage(source)
  } catch (error) {
    if (source === defaultLogoUrl) throw error
    console.warn("Configured company logo could not be used; trying the bundled Kiya Learning logo.", error)
    return loadImage(defaultLogoUrl)
  }
}

function safeFilename(value) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[^\w-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "student"
}

function formatDate(value) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "long" }).format(new Date(value))
}

export async function downloadCertificate(attempt, student, settings) {
  if (!attempt.resultsReleased || !attempt.scoreIsFinal || attempt.status === "in_progress") {
    throw new Error("A certificate is available after the final result has been released.")
  }

  const companyName = settings?.general?.websiteName || "Kiya Learning"
  const tagline = settings?.general?.tagline || "Learn the Progressive Way"
  const websiteUrl = settings?.general?.websiteUrl || window.location.origin
  const contact = settings?.contact || {}
  const companyColor = getColor(settings?.branding?.primaryColor, "#ef2b2b")
  const logo = await loadCompanyLogo(settings?.branding?.logoUrl)
  const { jsPDF } = await import("jspdf")
  const document = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" })
  const width = document.internal.pageSize.getWidth()
  const height = document.internal.pageSize.getHeight()
  const navy = [27, 43, 68]
  const muted = [105, 119, 140]
  const border = [225, 231, 240]
  const submittedAt = attempt.submittedAt || attempt.startedAt
  const dateLabel = formatDate(submittedAt)
  const studentName = student?.name || "Student"
  const testTitle = attempt.testSeries?.title || "Assessment"
  const logoMaxWidth = 39
  const logoMaxHeight = 24
  const logoWidth = Math.min(logoMaxWidth, (logoMaxHeight * logo.width) / logo.height)
  const logoHeight = (logoWidth * logo.height) / logo.width

  document.setFillColor(249, 251, 254)
  document.rect(0, 0, width, height, "F")
  document.setFillColor(...companyColor)
  document.rect(0, 0, width, 5, "F")
  document.setDrawColor(...border)
  document.setLineWidth(0.6)
  document.roundedRect(9, 10, width - 18, height - 20, 4, 4, "S")
  document.addImage(logo.data, "JPEG", 19, 15 + (logoMaxHeight - logoHeight) / 2, logoWidth, logoHeight)

  document.setTextColor(...navy)
  document.setFont("helvetica", "bold")
  document.setFontSize(15)
  document.text(companyName, 64, 23)
  document.setFont("helvetica", "normal")
  document.setTextColor(...muted)
  document.setFontSize(8)
  document.text(tagline, 64, 29)

  const companyDetails = [
    websiteUrl.replace(/^https?:\/\//i, "").replace(/\/$/, ""),
    contact.contactEmail || contact.supportEmail,
    contact.phoneNumber,
  ].filter(Boolean).join("  |  ")
  document.text(document.splitTextToSize(companyDetails, 105), width - 18, 19, { align: "right" })

  document.setDrawColor(...border)
  document.line(19, 43, width - 19, 43)
  document.setTextColor(...companyColor)
  document.setFont("helvetica", "bold")
  document.setFontSize(22)
  document.text("CERTIFICATE OF COMPLETION", width / 2, 66, { align: "center" })

  document.setTextColor(...muted)
  document.setFont("helvetica", "normal")
  document.setFontSize(10)
  document.text("This certificate is proudly presented to", width / 2, 82, { align: "center" })

  document.setTextColor(...navy)
  document.setFont("helvetica", "bold")
  document.setFontSize(27)
  const studentNameLines = document.splitTextToSize(studentName, width - 58)
  document.text(studentNameLines, width / 2, 101, { align: "center" })

  const nameBottom = 101 + (studentNameLines.length - 1) * 11
  document.setTextColor(...muted)
  document.setFont("helvetica", "normal")
  document.setFontSize(10)
  document.text("has completed the assessment", width / 2, nameBottom + 12, { align: "center" })

  document.setTextColor(...navy)
  document.setFont("helvetica", "bold")
  document.setFontSize(15)
  const testTitleLines = document.splitTextToSize(testTitle, width - 70)
  const testTitleY = nameBottom + 24
  document.text(testTitleLines, width / 2, testTitleY, { align: "center" })

  const testTitleBottom = testTitleY + (testTitleLines.length - 1) * 7
  let detailY = Math.max(151, testTitleBottom + 18)
  if (attempt.passed) {
    const medalX = width / 2
    const medalY = testTitleBottom + 8
    document.setFillColor(236, 177, 52)
    document.circle(medalX, medalY, 3.2, "F")
    document.setDrawColor(255, 255, 255)
    document.setLineWidth(0.7)
    document.line(medalX - 1.4, medalY, medalX - 0.4, medalY + 1)
    document.line(medalX - 0.4, medalY + 1, medalX + 1.6, medalY - 1.2)
    document.setTextColor(...companyColor)
    document.setFont("helvetica", "bold")
    document.setFontSize(8)
    document.text("Congratulations! Wishing you continued success.", width / 2, medalY + 8, { align: "center" })
    detailY = Math.max(detailY, medalY + 14)
  }

  const detailWidth = 76
  const detailGap = 9
  const detailStart = (width - (detailWidth * 3 + detailGap * 2)) / 2
  const details = [
    { label: "FINAL SCORE", value: `${attempt.score} / ${attempt.maxScore}` },
    { label: "RESULT", value: attempt.passed ? "PASSED" : "COMPLETED" },
    { label: "DATE COMPLETED", value: dateLabel },
  ]
  details.forEach((detail, index) => {
    const x = detailStart + index * (detailWidth + detailGap)
    document.setFillColor(255, 255, 255)
    document.setDrawColor(...border)
    document.roundedRect(x, detailY, detailWidth, 24, 3, 3, "FD")
    document.setTextColor(...muted)
    document.setFont("helvetica", "bold")
    document.setFontSize(7)
    document.text(detail.label, x + detailWidth / 2, detailY + 8, { align: "center" })
    document.setTextColor(...navy)
    document.setFontSize(10)
    document.text(String(detail.value), x + detailWidth / 2, detailY + 17, { align: "center" })
  })

  const address = contact.officeAddress?.trim()
  const footerDetails = [
    address,
    contact.contactEmail || contact.supportEmail,
    contact.phoneNumber,
  ].filter(Boolean).join("  |  ")
  document.setDrawColor(...border)
  document.line(19, 184, width - 19, 184)
  document.setTextColor(...muted)
  document.setFont("helvetica", "normal")
  document.setFontSize(7)
  if (footerDetails) document.text(document.splitTextToSize(footerDetails, width - 50), width / 2, 191, { align: "center" })
  document.setFontSize(6)
  document.text(`Certificate ID: ${String(attempt.id).slice(-10).toUpperCase()}`, width / 2, 201, { align: "center" })

  document.save(`${safeFilename(studentName)}-${safeFilename(testTitle)}-certificate.pdf`)
}
