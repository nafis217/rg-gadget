FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY . .
# The solution is .slnx (needs SDK 9+), so restore/publish the API project directly.
RUN dotnet restore src/RgGadget.Api/RgGadget.Api.csproj
RUN dotnet publish src/RgGadget.Api/RgGadget.Api.csproj -c Release --no-restore -o /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /app/publish .
RUN mkdir -p /app/storage && chown app:app /app/storage
# Run as the image's built-in non-root user.
USER app
EXPOSE 5000
ENTRYPOINT ["dotnet", "RgGadget.Api.dll"]
